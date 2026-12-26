// Without the components, whose styles need a page while they are served from their source.
import { createLibPdfProcessor } from '../../packages/@mantine-vue/pdf-viewer/src/engine/libpdf'
import { exposePdfProcessor } from '../../packages/@mantine-vue/pdf-viewer/src/engine/worker'

exposePdfProcessor(self, createLibPdfProcessor())
