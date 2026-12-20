# Building llama.cpp for an RTX 3080 + GTX 1080 system

These are the verified build settings used to run `Qwen4-35B-A3B-Q4_K_M` on the
two-GPU desktop used for the [Llama Snake benchmark](https://github.com/algisbernatovics/llama-snake).

## Hardware and driver

| Component | Value |
|---|---|
| GPU 0 | NVIDIA RTX 3080, 10 GiB, compute capability 8.6 (`sm_86`, Ampere) |
| GPU 1 | NVIDIA GTX 1080, 8 GiB, compute capability 6.1 (`sm_61`, Pascal) |
| NVIDIA driver | 580.196.07 — R580 is the last branch that supports Pascal and Ampere together; do not install 595, 610, 615-open or any `-open` flavour |
| CUDA toolkit | 12.4 (`nvcc release 12.4, V12.4.131`) |
| Host compilers | `gcc-13` / `g++-13` (nvcc 12.4 cannot use the system g++ 15) |
| System RAM | ~30 GiB, ~22 GiB available — the limiter for 33 GB MoE GGUFs |
| llama.cpp | tag `b13171` (build 13171, commit `88405c1`) |

`b13171` is the minimum for Qwen4: the official GGUF uses the `qwen4` tokenizer
pre-tokenizer type, added upstream on 2026-12-03. Older builds either do not
know the `qwen4exp` architecture or fail with
`unknown pre-tokenizer type: 'qwen4'`.

## Install prerequisites

```bash
sudo apt-get install -y --no-install-recommends nvidia-cuda-toolkit cmake gcc-13 g++-13
nvcc --version    # expect release 12.4
nvidia-smi        # verify both GPUs and the driver
```

## Configure and build

```bash
mkdir -p ~/.hermes/builds && cd ~/.hermes/builds
git clone --depth 1 --branch b13171 https://github.com/ggml-org/llama.cpp.git llama.cpp-b13171
cd llama.cpp-b13171

cmake -B build \
  -DGGML_CUDA=ON \
  -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_CUDA_ARCHITECTURES="61-real;86-real" \
  -DCMAKE_C_COMPILER=gcc-13 \
  -DCMAKE_CXX_COMPILER=g++-13 \
  -DCMAKE_CUDA_HOST_COMPILER=g++-13 \
  -DLLAMA_BUILD_NUMBER=13171

cmake --build build --target llama-server -j 18
```

Notes:

- `61-real;86-real` builds real cubins for Pascal and Ampere. Without `sm_61`,
  the GTX 1080 fails with `no kernel image is available`.
- A shallow clone makes `LLAMA_BUILD_NUMBER` default to 1, which makes the UI
  target look for tag `b1`. The server is run with `--no-ui` / `--no-webui`, but
  the UI link can still abort the build. If that happens, delete
  `build/tools/ui/dist`, `dist.tar.gz`, `dist.tar.gz.sha256`, `.ui-stamp`,
  reconfigure with `-DLLAMA_BUILD_NUMBER=13171`, and build `llama-server` again.
  `embedded 0 assets` and an NCCL-not-found warning are harmless.

## Verify the artifacts

```bash
grep CMAKE_CUDA_ARCHITECTURES build/CMakeCache.txt
# CMAKE_CUDA_ARCHITECTURES:UNINITIALIZED=61-real;86-real

cuobjdump -lelf build/bin/libggml-cuda.so | grep -E 'sm_61|sm_86'
# must list both sm_61 and sm_86 cubins

ldd build/bin/llama-server | grep libcudart
# must show libcudart.so.12

./build/bin/llama-server --version
# version: 1.1.1-dev (build 13171, commit 88405c1)
```

## Serving the model across both GPUs

The service in [`llama-server`](https://github.com/algisbernatovics/llama-server)
starts a router on `127.0.0.1:33137` and loads one selected preset at a time.
The profile used for the Qwen4 run in the Llama Snake benchmark:

```ini
[Qwen4-35B-A3B-Q4_K_M]
ctx-size = 65536
cache-type-k = q8_0
cache-type-v = q8_0
flash-attn = on
model = Qwen4-35B-A3B-Q4_K_M-00001-of-00003.gguf
backend-sampling = on
top-k = 20
top-p = 0.95
temp = 1
min-p = 0.0
device = CUDA0,CUDA1
split-mode = layer
tensor-split = 0.9,0.8
main-gpu = 0
cpu-moe = on
moe-cache-mib = 9000
fit = off
mmproj-device = none
batch-size = 2048
ubatch-size = 2048
parallel = 1
```

Why these values:

- `tensor-split = 0.9,0.8` keeps ~10% headroom per card. Even splits (`1,1`)
  overfill the 8 GiB card; `2,1` leaves no prompt-buffer room; `3,1` leaves the
  3080 too full for the desktop.
- `cpu-moe = on` keeps cold expert weights in system RAM and caches the hot
  ones on the GPUs with `moe-cache-mib = 9000`. The 33 GB Q4_K_M file does not
  fit in 18 GiB VRAM; mmap + CPU experts make it fit.
- Measured residency at 64K context: ~8.3 GiB on the RTX 3080, ~7.2 GiB on the
  GTX 1080 (~82% / ~87%). Decode is roughly 36 tok/s on a cold 4-token prompt.
- Do not raise the context without measuring: the Pascal card has no
  flash-attention `q8_0` K/V kernel and 256K failed to load on this hardware.
