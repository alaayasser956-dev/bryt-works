# BRYT WORKS

The BRYT WORKS website. Every site in the portfolio has an object modelled in 3D.

- `index.html`, `styles.css`, `script.js`: the page, the wall of previews, the CMS demo and the form
- `objects.js`: the six 3D objects, built in code
- `stage.js`: places the objects over the page and moves them
- `vendor/three.min.js`: three.js (MIT, licence alongside)

`letters/` is a separate design with its own files.

No build step. Serve the folder with any web server. The form is not connected: add one Web3Forms key per inbox at the top of `script.js`.
