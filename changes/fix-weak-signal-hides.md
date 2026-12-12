- Home: the "Weak signal? Open the text-only page" line really stays hidden now unless the page is slow, and leaves
  no empty band while hidden. Three broken spots in style.css had been making the browser skip whole rules: a
  leftover line of the removed call row (which dropped the line's hidden state), a stray closing brace (which dropped
  the tile preview spacing) and a comment with no opening (which dropped the alert sign-up page's two-column layout).
  A new test, tools/test_css_braces.js, fails when a stylesheet has either kind of leftover.
