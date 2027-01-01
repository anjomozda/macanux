# Fonts for figlet

A font is a text file `src/fonts/<name>.font`. A new file is a new font: `figlet` lists it and
completes its name by itself.

It starts with its settings, one on a line, and an empty line:

| Setting  | Meaning                                                              |
| -------- | -------------------------------------------------------------------- |
| `ink`    | The character that a pixel is printed with, `█` when it is left out  |
| `lean`   | Columns that every row is further left than the one above, 0 if none |
| `height` | Rows of every letter                                                 |

Then the letters follow in blocks. The first line of a block names them, and below it stand
`height` rows where `o` is a pixel and a space is nothing:

```text
A   B   C
 o  oo   oo
o o o o o
ooo oo  o
o o o o o
o o oo   oo
```

A letter begins in the column of its name and ends one column before the next name, so the
distance between two names decides how wide it is. At least one letter of a block has to reach its
last column. Empty lines between blocks are ignored.

A font needs the letters A to Z, the digits and the punctuation that `banner` has. The space draws
itself, and everything else becomes the `?` of the font.
