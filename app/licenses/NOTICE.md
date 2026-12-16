# 第三方组件

以下项目由各自的作者维护。MangaFlow 只在本地调用它们，模型文件来源和校验值可在 `catalog.json` 查看。

- [llama.cpp b13304](https://github.com/ggml-org/llama.cpp/tree/b13304) 使用 MIT 许可，见 llama.cpp-MIT.txt。OpenMP 通知位于 llama 和 models/runtime-vulkan。
- [PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR) 使用 Apache 2.0，许可正文见 Apache-2.0.txt。PP-OCRv6 Small 的 ONNX 文件取自 [RapidOCR 模型库](https://www.modelscope.cn/models/RapidAI/RapidOCR)。
- [Manga-LaMa](https://huggingface.co/dreMaz/AnimeMangaInpainting) 的 ONNX 权重来自 [Manga Translator UI](https://github.com/hgmzhn/manga-translator-ui)。MangaFlow 对推理图做了 DirectML 适配，未修改已训练的权重。
- [Comic Text Detector](https://github.com/dmMaze/comic-text-detector) 的 ONNX 权重来自 [manga-image-translator](https://github.com/zyddnys/manga-image-translator/releases/tag/beta-0.3)。
- Python、Pillow、OpenCV、NumPy、ONNX Runtime 及其依赖的许可随 runtime 目录提供。DirectML 相关通知位于 dml/onnxruntime。WebView2 SDK 许可和声明位于程序根目录。

可选的大语言模型、扩展推理库与第三方云服务分别适用提供方的许可和服务条款。
