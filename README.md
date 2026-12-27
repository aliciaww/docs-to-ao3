# Docs to AO3

A Google Docs editor add-on that turns the active document into HTML for Archive of Our Own (AO3). Preview chapters, track their status, and copy the title or HTML from the sidebar.

[Project page](https://lycheelabs.dpdns.org/docs-to-ao3.html) · [Privacy policy](https://lycheelabs.dpdns.org/privacy.html) · [Terms](https://lycheelabs.dpdns.org/terms.html)

## Demo

![Docs to AO3 walkthrough showing the chapter list, preview, and HTML view](screenshots/docs-to-ao3-demo.gif)

The walkthrough uses three views captured from a sample Google Doc. See [Demo creation](DEMO.md) for the capture and conversion steps.

## Screenshots

![Docs to AO3 open beside a sample Google Doc](screenshots/docs-to-ao3-overview.jpg)

The sidebar's HTML and export controls, shown in detail.

<img src="screenshots/docs-to-ao3-sidebar.jpg" alt="Detail of the AO3 Formatter HTML tab and copy controls" width="330">

## Quick setup with a template

[Make a copy of the Docs to AO3 starter template](https://docs.google.com/document/d/1BJQuhuHTeAVOHQ3qkbEk8-Hz5KeFkMay5NQN0dGxhF4/copy). The copy includes the bound Apps Script, sidebar, setup instructions, and sample text. Open **Extensions → Docs to AO3 → Open Sidebar** in your copy. Review Google's authorization prompt before using it. Delete the sample and instructions when you're ready to add your fic.

## Use it in your own Google Doc

1. Open a Google Doc and choose **Extensions → Apps Script**.
2. Replace the contents of the default script file with [Code.gs](Code.gs).
3. Click **+** next to Files, choose **HTML**, and name the file `Sidebar`. Paste the contents of [Sidebar.html](Sidebar.html).
4. Open **Project Settings** and enable **Show "appsscript.json" manifest file in editor**. Return to the editor and replace the manifest with [appsscript.json](appsscript.json).
5. Save the project and reload the Google Doc. Open the script's menu under **Extensions**, then choose **Open Sidebar**. If Google asks for authorization, review the requested access and authorize the script.
6. In the sidebar, use **Export** to open a chapter. Choose **Preview** or **HTML**, then copy the chapter title or AO3-compatible HTML.

This creates a script attached to that document. Repeat the setup for another document, or make a copy of the document with its bound script.

## Formatting settings

Open the gear icon in the sidebar to choose how chapters are split. The default is Heading 1. You can also choose Title, Subtitle, Heading 2, Heading 3, or document tabs. Settings include divider conversion, a custom divider, extra divider spacing, removal of blank paragraphs, and spacing around formatted text.

Chapter status can be set to Outline, Draft, Complete, or Posted. Settings and status labels are stored in the document's Apps Script properties. The script does not edit the document body or post to AO3.

## Permissions and limitations

The manifest requests access to the current document and the editor sidebar interface. The script reads the active document to generate the output and stores settings and chapter status in document properties. Review the output before posting. Images and other non-text inline elements are skipped. Tables are flattened into text and list items are rendered as bullets.

## Develop or publish an editor add-on

For a standalone Editor add-on, create a standalone Apps Script project and add the same three files. Use **Deploy → Test deployments** to enable the Editor add-on deployment type, select a Google Doc as the test document, and save and execute the test. See [Google's testing guide](https://developers.google.com/workspace/add-ons/how-tos/testing-editor-addons). Publishing requires a Google Cloud project and the Workspace Marketplace configuration and review process.

## License and support

Released under the [MIT License](LICENSE). For questions, email [docstoao3@googlegroups.com](mailto:docstoao3@googlegroups.com).
