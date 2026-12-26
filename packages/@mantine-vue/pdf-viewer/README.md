# @mantine-vue/pdf-viewer

Display PDFs in Vue 3, fill out forms and add annotations. You can also rearrange pages,
sign documents and export the result in the browser. Editing existing content and applying
redactions require a content engine.

## Installation

```bash
yarn add @mantine-vue/pdf-viewer @mantine-vue/core @mantine-vue/hooks pdfjs-dist@6 @libpdf/core@~0.5.4

# or with npm
npm i @mantine-vue/pdf-viewer @mantine-vue/core @mantine-vue/hooks pdfjs-dist@6 @libpdf/core@~0.5.4
```

Add `@embedpdf/pdfium` to redact and to change existing content, and `tesseract.js` to recognize text on scans.

Use Vue `^3.5.0` and matching Mantine Vue package versions. Wrap your application in
`MantineProvider` and import the styles after those of the core package.

```ts
import '@mantine-vue/core/styles.css'
import '@mantine-vue/pdf-viewer/styles.css'
```

## Usage

```vue
<script setup lang="ts">
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { configurePdfJs, PdfViewer } from '@mantine-vue/pdf-viewer'

configurePdfJs({ workerSrc })
</script>

<template>
  <PdfViewer source="/contract.pdf" style="height: 640px" />
</template>
```

## Without the component

Use [usePdfViewer](https://mantine-vue.dev/pdf-viewer/use-pdf-viewer) to build your own controls.
Wait for the document and its fields before filling in a form.

```ts
import { usePdfViewer } from '@mantine-vue/pdf-viewer'

const controller = usePdfViewer()

async function downloadContract() {
  if (await controller.open('/contract.pdf')) {
    await controller.forms.load()
    controller.forms.setValues({ client: 'Acme' })
    await controller.output.download({ flattenForms: true })
  }
}
```

## Security

Permissions in the browser guide users, but do not protect a document. Check access on your server.
Read [security](https://mantine-vue.dev/pdf-viewer/security) before you rely on redaction,
signatures, passwords or the audit log.

## Documentation

- [Getting started](https://mantine-vue.dev/pdf-viewer/getting-started)
- [Features and limitations](https://mantine-vue.dev/pdf-viewer/features)
- [Dependencies and troubleshooting](https://mantine-vue.dev/pdf-viewer/support)
