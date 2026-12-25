# Comparison with other Gantt components

This matrix was the checklist for the features of `@mantine-vue/gantt`. It is based on the public product
and documentation pages listed below, read in December 2026. The products were not installed or
tested, and their features and editions change, so check the pages before you rely on an entry.

- **Yes**: named, without a restriction to a paid edition
- **Paid**: only named for a paid edition (Bryntum Core or Enterprise, DHTMLX PRO, SVAR PRO)
- **?**: not named on the pages that were read, which does not mean that it is missing

Syncfusion is a commercial product as a whole, so **Yes** means that it is part of that product.

## Tasks

| Feature                     | This package | Bryntum | DHTMLX | Syncfusion | SVAR |
| --------------------------- | ------------ | ------- | ------ | ---------- | ---- |
| Hierarchy and summary tasks | Yes          | Yes     | Yes    | Yes        | Yes  |
| Milestones                  | Yes          | Yes     | Yes    | ?          | Yes  |
| Recurring tasks             | Yes          | ?       | ?      | ?          | ?    |
| Split tasks                 | Yes          | Paid    | Paid   | Yes        | Paid |
| Merging tasks               | Yes          | ?       | ?      | ?          | ?    |
| Inactive tasks              | Yes          | Paid    | Yes    | Yes        | Paid |
| Unscheduled tasks           | Yes          | ?       | Paid   | Yes        | Paid |
| Custom fields               | Yes          | Yes     | ?      | ?          | ?    |
| Custom types of tasks       | Yes          | ?       | Yes    | ?          | ?    |
| WBS codes                   | Yes          | Yes     | Paid   | Yes        | Paid |
| Rollups                     | Yes          | Paid    | ?      | Yes        | Paid |
| Indicators                  | Yes          | Paid    | ?      | Yes        | ?    |
| Links between projects      | Yes          | ?       | ?      | ?          | ?    |

## Scheduling

| Feature                          | This package | Bryntum | DHTMLX | Syncfusion | SVAR |
| -------------------------------- | ------------ | ------- | ------ | ---------- | ---- |
| Automatic scheduling             | Yes          | Yes     | Paid   | Yes        | Paid |
| Manual scheduling                | Yes          | Yes     | ?      | Yes        | Paid |
| Backward scheduling              | Yes          | Yes     | Yes    | ?          | ?    |
| Four types of dependencies       | Yes          | ?       | Yes    | Yes        | Yes  |
| Lag and lead                     | Yes          | ?       | ?      | Yes        | ?    |
| Constraints                      | Yes          | Yes     | Paid   | Yes        | Paid |
| Deadlines                        | Yes          | Yes     | Paid   | ?          | Paid |
| Critical path                    | Yes          | Paid    | Paid   | Yes        | Paid |
| Slack                            | Yes          | Paid    | ?      | ?          | Paid |
| Conflicts with solutions         | Yes          | Yes     | ?      | ?          | Paid |
| Calendars of tasks and resources | Yes          | Paid    | Paid   | Yes        | Paid |
| Effort                           | Yes          | Paid    | Paid   | Yes        | ?    |
| Automatic leveling               | Yes          | ?       | ?      | Yes (AI)   | ?    |
| What-if scenarios                | Yes          | ?       | Paid   | ?          | ?    |
| Baselines                        | Yes          | Paid    | Paid   | Yes        | Paid |
| Progress line                    | Yes          | Paid    | Yes    | Yes        | Paid |
| S-curve                          | Yes          | Paid    | Yes    | Yes        | Paid |

Bryntum offers version history instead of scenarios, which keeps earlier states of a plan.

## Resources and costs

| Feature                   | This package | Bryntum | DHTMLX | Syncfusion | SVAR |
| ------------------------- | ------------ | ------- | ------ | ---------- | ---- |
| Assignments               | Yes          | Paid    | Paid   | Yes        | Paid |
| Utilization and histogram | Yes          | Yes     | Paid   | ?          | Paid |
| Overallocation            | Yes          | ?       | ?      | Yes        | Paid |
| Different hours per day   | No           | Paid    | ?      | ?          | ?    |
| Grouping by resource      | Yes          | Paid    | Paid   | Yes        | Paid |
| Costs                     | Yes          | Paid    | ?      | ?          | ?    |
| Budget and earned value   | Yes          | ?       | ?      | ?          | ?    |

## Timeline and task list

| Feature                      | This package | Bryntum | DHTMLX | Syncfusion | SVAR |
| ---------------------------- | ------------ | ------- | ------ | ---------- | ---- |
| Several header rows          | Yes          | Yes     | Yes    | Yes        | Yes  |
| Zoom                         | Yes          | Yes     | Yes    | Yes        | Yes  |
| Endless scrolling            | Yes          | Yes     | ?      | Yes        | ?    |
| Hidden free time             | Yes          | ?       | Paid   | ?          | ?    |
| Markers and ranges           | Yes          | Yes     | Yes    | Yes        | Paid |
| Custom bars                  | Yes          | Yes     | ?      | Yes        | Yes  |
| Buttons to bars out of sight | Yes          | Paid    | ?      | ?          | ?    |
| Editing cells                | Yes          | Yes     | Yes    | Yes        | Yes  |
| Task form                    | Yes          | Yes     | Yes    | Yes        | Yes  |
| Sorting                      | Yes          | ?       | Yes    | Yes        | Yes  |
| Filters                      | Yes          | Yes     | Yes    | Yes        | Yes  |
| Groups                       | Yes          | Paid    | Paid   | ?          | Paid |
| Sums                         | Yes          | Yes     | ?      | Yes        | ?    |
| Fixed columns                | Yes          | Yes     | ?      | Yes        | ?    |
| Undo and redo                | Yes          | Paid    | Paid   | Yes        | Paid |
| Clipboard                    | Yes          | Paid    | ?      | Yes        | ?    |
| Context menu                 | Yes          | Yes     | Yes    | Yes        | Yes  |

## Platform

| Feature                       | This package | Bryntum | DHTMLX | Syncfusion | SVAR |
| ----------------------------- | ------------ | ------- | ------ | ---------- | ---- |
| Virtual rows and timeline     | Yes          | ?       | Yes    | Yes        | Yes  |
| Loading children on demand    | Yes          | ?       | Paid   | Yes        | Yes  |
| Real-time changes             | Yes          | Paid    | ?      | ?          | Yes  |
| Permissions and audit records | Yes          | ?       | ?      | ?          | ?    |
| PDF                           | Yes          | Paid    | Yes    | Yes        | Paid |
| PNG                           | Yes          | Paid    | Yes    | ?          | Paid |
| Excel export                  | Yes          | Paid    | Yes    | Yes        | Paid |
| Excel or CSV import           | Yes          | ?       | Yes    | ?          | Yes  |
| iCalendar                     | Yes          | Yes     | Yes    | Yes        | ?    |
| Microsoft Project XML         | Yes          | Paid    | Yes    | ?          | Paid |
| Primavera P6                  | No           | Paid    | Yes    | ?          | ?    |
| Keyboard                      | Yes          | ?       | Yes    | Yes        | Yes  |
| Screen readers                | Yes          | ?       | Yes    | Yes        | ?    |
| Right-to-left                 | Yes          | ?       | Yes    | Yes        | ?    |
| Localization                  | Yes          | Yes     | Yes    | Yes        | Yes  |
| Server-side rendering         | Yes          | ?       | ?      | ?          | Yes  |
| AI assistant                  | No           | Paid    | ?      | Yes        | Yes  |

## Where others go further

- Bryntum and DHTMLX read Primavera P6 files. DHTMLX uses an export service for it.
- Bryntum Enterprise has time-phased assignments, so hours can differ from day to day.
- DHTMLX includes more than 50 translations. This package includes English and
  accepts own labels.
- Bryntum and Syncfusion offer AI features, SVAR an MCP server.

The [documentation](https://mantine-vue.dev/gantt/features) lists all limitations of this package.

Telerik KendoReact and DevExtreme were read as well. Their pages describe editing, sorting, filtering,
dependencies and templates, and do not mention critical path, calendars or baselines.

## Sources

- <https://bryntum.com/products/gantt/>, <https://bryntum.com/products/gantt/features/>,
  <https://bryntum.com/products/gantt/examples/>
- <https://dhtmlx.com/docs/products/dhtmlxGantt/>, <https://docs.dhtmlx.com/gantt/>,
  <https://docs.dhtmlx.com/gantt/guides/editions-comparison/>
- <https://www.syncfusion.com/gantt-sdk/react-gantt-chart>,
  <https://help.syncfusion.com/gantt-sdk/react/gantt-chart/getting-started>,
  <https://help.syncfusion.com/gantt-sdk/react/gantt-chart/module>
- <https://svar.dev/react/gantt/>, <https://docs.svar.dev/react/gantt/overview/>
- <https://www.telerik.com/kendo-react-ui/components/gantt>
- <https://js.devexpress.com/React/Documentation/Guide/UI_Components/Gantt/Overview/>
