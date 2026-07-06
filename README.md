# ApiZero Barcode Scanner

浏览器商品条码扫码查询工具。打开网页，摄像头本地识别 EAN / UPC 条码，然后调用 ApiZero `barcode-lookup` 接口返回商品名称、品牌、规格、厂商、参考价和图片。

网站名称：**ApiZero Barcode Scanner**  
中文定位：**商品条码扫码查询工具**  
Live Demo：https://magegojo.github.io/barcode-lookup-demo/  
ApiZero 官网：https://apizero.cn  
API 文档：https://apizero.cn/aidocs/barcode-lookup  
接口地址：https://v1.apizero.cn/api/barcode-lookup

## 为什么做这个项目

很多开发者要的不是一个“API 平台介绍”，而是一个能马上跑通的场景：

- 扫码获取商品名称、品牌、规格和图片。
- 库存录入时自动补全商品资料。
- 电商/ERP/记账 App 里快速接商品条码查询。
- 评估免费商品条码查询 API 是否可靠。

这个仓库就是一个最短路径 Demo：摄像头扫码、本地识别、调用 ApiZero、展示结果。

## 功能

- 摄像头本地识别 EAN / UPC 商品条码。
- 支持手动输入 8-14 位数字条码。
- 展示商品图片、名称、品牌、规格、厂商、参考价。
- 匿名额度可直接试用，额度不足时可填写 ApiZero API Key。
- 摄像头失败、条码格式错误、未收录、限流都有明确提示。
- ZXing 扫码库按需加载，首屏更轻。

## 快速开始

```bash
npm install
npm run dev
```

浏览器打开终端输出的本地地址。摄像头能力要求 HTTPS、localhost 或 127.0.0.1。

## 示例条码

```text
6921168509256
```

## API Key

默认不需要 Key，使用匿名免费额度。匿名额度用完后，可以在页面里填写 ApiZero API Key。

浏览器请求带 Key 时使用 `Authorization` header，避免 `X-API-Key` 在 CORS 预检里被拦截。

## 构建

```bash
npm run build
npm run preview
```

## 部署

本项目是纯前端静态站点，可部署到 GitHub Pages、Vercel、Netlify 或任意静态文件服务器。

仓库内置 GitHub Pages workflow，推送到 `main` 后会自动构建 `dist` 并部署到：

```text
https://magegojo.github.io/barcode-lookup-demo/
```

## 文档

- `docs/design.md`：产品设计文档。
- `docs/ui-prototype.html`：可直接打开的 UI 原型。

## 隐私说明

摄像头视频只在浏览器本地用于条码识别，不会上传图片或视频。页面只会把识别出的条码数字提交给 ApiZero 查询商品信息。

## License

MIT
