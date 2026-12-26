# Comparison with other PDF products

This matrix was the checklist for the features of `@mantine-vue/pdf-viewer`. It is based on the
public product and documentation pages listed below, read in December 2026. The products were not
installed or tested, and their features and editions change, so check the pages before you rely on an entry.

- **Yes**: named on the pages, or included in this package
- **Own**: works with a library or service that you add
- **Add-on**: named as a separate product or paid addition
- **Server**: named together with a server product
- **No**: not part of this package
- **?**: not named on the pages that were read, which does not mean that it is missing

Syncfusion, Apryse and Nutrient sell development kits. Foxit PDF Editor is an application for end users, which was
included for its features and its interface. All four are commercial products.

## Viewing and text

| Feature             | This package | Syncfusion | Apryse | Nutrient | Foxit |
| ------------------- | ------------ | ---------- | ------ | -------- | ----- |
| Thumbnails, outline | Yes          | Yes        | Yes    | Yes      | Yes   |
| Presentation        | Yes          | ?          | ?      | Yes      | ?     |
| Layers              | Yes          | ?          | ?      | Yes      | ?     |
| Several documents   | Yes          | ?          | ?      | ?        | ?     |
| Visual comparison   | Yes          | Yes        | Yes    | Yes      | Yes   |
| Comparison of words | Yes          | Yes        | Yes    | Yes      | ?     |
| Search              | Yes          | Yes        | Yes    | Yes      | ?     |
| Text recognition    | Own          | ?          | Yes    | Server   | Yes   |
| Right to left       | Yes          | Yes        | ?      | Yes      | ?     |
| Text reflow         | No           | ?          | ?      | Yes      | ?     |
| Reading aloud       | Yes          | ?          | ?      | Yes      | ?     |

## Annotations and collaboration

| Feature                              | This package | Syncfusion | Apryse | Nutrient | Foxit |
| ------------------------------------ | ------------ | ---------- | ------ | -------- | ----- |
| Markup, pen, shapes, notes, stamps   | Yes          | Yes        | Yes    | Yes      | Yes   |
| Measurements with a scale            | Yes          | ?          | Yes    | Yes      | Yes   |
| Snapping to drawings while measuring | No           | ?          | Yes    | ?        | ?     |
| Replies and status                   | Yes          | ?          | ?      | Yes      | Yes   |
| Mentions                             | Yes          | ?          | ?      | Yes      | ?     |
| XFDF                                 | Yes          | ?          | Yes    | Yes      | ?     |
| Flattening                           | Yes          | ?          | ?      | Yes      | ?     |
| Collaboration in real time           | Own          | Yes        | Yes    | Server   | Yes   |

## Forms and signatures

| Feature                              | This package | Syncfusion | Apryse | Nutrient | Foxit  |
| ------------------------------------ | ------------ | ---------- | ------ | -------- | ------ |
| Filling in                           | Yes          | Yes        | Yes    | Yes      | Yes    |
| Designer                             | Yes          | Yes        | Yes    | Yes      | Yes    |
| Calculations and conditions          | Yes          | ?          | ?      | ?        | ?      |
| Scripts of documents                 | No           | ?          | ?      | Yes      | ?      |
| Drawn, typed and uploaded signatures | Yes          | Yes        | ?      | Yes      | Add-on |
| Digital signatures                   | Yes          | Yes        | Yes    | Yes      | ?      |
| Verification                         | Yes          | Add-on     | Yes    | Yes      | ?      |
| Check for revoked certificates       | No           | ?          | ?      | ?        | ?      |

## Pages and content

| Feature                         | This package | Syncfusion | Apryse | Nutrient | Foxit |
| ------------------------------- | ------------ | ---------- | ------ | -------- | ----- |
| Reorder, rotate, insert, delete | Yes          | Yes        | ?      | Yes      | Yes   |
| Merge, split, extract           | Yes          | ?          | ?      | Yes      | Yes   |
| Crop                            | Yes          | ?          | ?      | Yes      | Yes   |
| Watermarks                      | Yes          | ?          | ?      | Yes      | ?     |
| Page and Bates numbers          | Yes          | ?          | ?      | Yes      | Yes   |
| Edit text and images            | Yes          | No         | Yes    | Add-on   | Yes   |
| Reduce the size                 | Yes          | ?          | ?      | ?        | Yes   |
| PDF/A                           | No           | ?          | Yes    | Yes      | ?     |
| Office conversion               | Own          | ?          | Yes    | Yes      | Yes   |
| CAD files                       | No           | ?          | Yes    | ?        | ?     |

## Security

| Feature                     | This package | Syncfusion | Apryse | Nutrient | Foxit |
| --------------------------- | ------------ | ---------- | ------ | -------- | ----- |
| Encryption and permissions  | Yes          | Yes        | Yes    | Yes      | Yes   |
| Permanent redaction         | Yes          | Yes        | Yes    | Yes      | Yes   |
| Redaction by pattern        | Yes          | ?          | Yes    | Yes      | Yes   |
| Sanitizing                  | Yes          | ?          | Yes    | ?        | ?     |
| Audit log with a hash chain | Yes          | ?          | ?      | ?        | ?     |

## Integration

| Feature                                | This package | Syncfusion | Apryse  | Nutrient | Foxit  |
| -------------------------------------- | ------------ | ---------- | ------- | -------- | ------ |
| Vue                                    | Yes          | Yes        | Wrapper | Yes      | ?      |
| Composables without an interface       | Yes          | ?          | ?       | Yes      | ?      |
| Custom toolbar                         | Yes          | ?          | Yes     | Yes      | ?      |
| Replaceable engines                    | Yes          | ?          | ?       | ?        | ?      |
| Drafts and autosave                    | Yes          | ?          | ?       | Yes      | ?      |
| Printing                               | Yes          | Yes        | ?       | Yes      | ?      |
| Dark mode                              | Yes          | ?          | ?       | Yes      | ?      |
| Translations                           | Yes          | Yes        | ?       | Yes      | ?      |
| Assistant with artificial intelligence | No           | Yes        | ?       | Add-on   | Add-on |

"Yes" does not say how good something is. The other products have been developed for many years, handle
more damaged and unusual files, offer support, and were audited in areas in which this package was not.

## Implementation checklist

All of these are implemented. The second column says how each one was tested. Unit tests are in `src/__tests__`, those for the browser
in `e2e/tests/pdf*.e2e.ts`.

| Feature                                                           | Tested                                                          |
| ----------------------------------------------------------------- | --------------------------------------------------------------- |
| Opening: URL, file, buffer, stream, password                      | Unit, browser                                                   |
| Damaged files, wrong types, network errors, size limit            | Unit                                                            |
| Thumbnails, outline, page number, keyboard, history               | Browser                                                         |
| Zoom with toolbar and wheel                                       | Browser                                                         |
| Zoom and drawing with fingers                                     | Browser with simulated touch, not on a device                   |
| Presentation                                                      | Browser                                                         |
| Full screen, layers, attachments, links                           | Browser                                                         |
| Reading aloud                                                     | Not tested                                                      |
| Selection, copying, search                                        | Unit, browser                                                   |
| Text recognition                                                  | Unit, with a replacement of the library                         |
| Markup, shapes, text, notes, stamps, measurements                 | Unit, browser                                                   |
| Replies, status, filters, XFDF, JSON, flattening                  | Unit, browser                                                   |
| Undo and redo                                                     | Unit, browser                                                   |
| Collaboration, conflicts, lost connections                        | Unit, two viewers in a browser                                  |
| Filling in, validation, calculations, conditions, data formats    | Unit, browser                                                   |
| Form designer                                                     | Unit, browser                                                   |
| Electronic signatures                                             | Unit, browser                                                   |
| Digital signatures, verification, several signatures              | Unit, browser                                                   |
| Timestamps, B-T to B-LTA                                          | Not tested                                                      |
| Reorder, rotate, duplicate, insert, delete, merge, split, extract | Unit, browser                                                   |
| Crop, watermarks, headers, page numbers                           | Unit, browser                                                   |
| Editing text and images                                           | Unit, browser                                                   |
| Outline, metadata, attachments                                    | Unit                                                            |
| Reducing the size of images                                       | Browser                                                         |
| Redaction, with a check of the file                               | Unit, browser                                                   |
| Passwords                                                         | Unit, browser                                                   |
| Sanitizing                                                        | Unit                                                            |
| Permissions, audit log                                            | Unit, browser                                                   |
| Printing, export as images, snapshot                              | Browser, without a printer                                      |
| Drafts                                                            | Unit, browser                                                   |
| Server, versions, autosave, conversion                            | Unit, with a replacement of the server                          |
| Processor in a worker                                             | Browser                                                         |
| Comparison, tabs, single page, signature pad                      | Unit, browser                                                   |
| Styles API, slots, actions, labels                                | Unit                                                            |
| Accessibility                                                     | axe in a browser, light and dark                                |
| Server rendering and hydration                                    | Unit                                                            |
| Appearance                                                        | Pictures in a browser, and saved files compared with the screen |
| Performance                                                       | Browser and benchmarks                                          |

## Not included

- Checking whether certificates were revoked
- Creating and checking PDF/A and PDF/UA, linearized files
- Scripts of documents and XFA forms
- Text reflow, snapping to drawings, 3D, video and CAD
- Conversion without a service, and an assistant with artificial intelligence

See [features and limitations](https://mantine-vue.dev/pdf-viewer/features) for the details.

## Sources

- Syncfusion: [product](https://www.syncfusion.com/pdf-viewer-sdk/vue-pdf-viewer),
  [overview](https://help.syncfusion.com/document-processing/pdf/pdf-viewer/vue/overview),
  [modules](https://help.syncfusion.com/document-processing/pdf/pdf-viewer/vue/feature-module)
- Apryse: [product](https://apryse.com/products/webviewer), [guides](https://docs.apryse.com/web/guides),
  [showcase](https://showcase.apryse.com/)
- Nutrient: [product](https://www.nutrient.io/sdk/web/), [guides](https://www.nutrient.io/guides/web/)
- Foxit: [PDF Editor](https://www.foxit.com/pdf-editor/)
