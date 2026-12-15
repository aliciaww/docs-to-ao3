# Demo creation

The README GIF uses three captures of a sample Google Doc with the add-on open. It shows the chapter list, the preview, and the HTML tab with the copy controls. The frames have short captions and are held long enough to read.

## Capture a walkthrough

1. Use a sample document with fictional text and no personal information.
2. Open the add-on sidebar and show the chapter list.
3. Select Export, show Preview, then select HTML.
4. Capture each view at the same window size. Keep the sidebar and document visible. Crop account details and unrelated browser tabs before sharing.
5. Keep each view on screen for about two to three seconds. Use a short loop and check that the text is readable at README size.

## Convert a screen recording

With FFmpeg installed, the following commands create a palette and a looping GIF from eight seconds of a recording, starting at two seconds. Change the input filename and times to match your recording.

```bash
ffmpeg -ss 2 -t 8 -i recording.mov -vf "fps=8,scale=960:-1:flags=lanczos,palettegen" -frames:v 1 palette.png
ffmpeg -ss 2 -t 8 -i recording.mov -i palette.png -filter_complex "fps=8,scale=960:-1:flags=lanczos[scaled];[scaled][1:v]paletteuse=dither=none" -loop 0 demo.gif
```

For still captures, assemble the views in order with captions and set their display durations before encoding. The published GIF follows this approach. Check the result for legibility and private information before committing it.

[FFmpeg filter documentation](https://ffmpeg.org/ffmpeg-filters.html#palettegen-1)
