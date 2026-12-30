# Samples

These are the programs in the cartridge's manual, with its titles.

| File | Title | What it does |
|---|---|---|
| `creepy-crawler.oci` | Creepy Crawler | A man flashes and buzzes at random positions |
| `creepy-crawler-2.oci` | Creepy Crawler 2 | The same, with a random graphic each time |
| `addition-a.oci` | Addition A | Adds two digits, and shows only the sum: `15` |
| `addition-b.oci` | Addition B | Shows the whole problem: `7+8=15` |
| `addition-c.oci` | Addition C | Like B, but the next key clears the screen and starts another sum |
| `multiplication.oci` | One Digit Multiplication | Multiplies two digits: `7×8=56` |
| `division.oci` | One Digit Division | Divides the first digit by the second: `8÷2=04`. `+R` means a remainder |
| `area.oci` | Go to Subroutine and Return | The area of a rectangle or triangle. Press the base, the height, then 1 for a rectangle or 2 for a triangle |
| `flash-card.oci` | One Digit Addition Flash Card | Asks you to add two numbers. Answer with two digits, like `07` |
| `six-letter-guess.oci` | Six Letter Guess | One player types a secret six letter word, and the other guesses its letters |
| `message.oci` | Message | Press 1 to 6 to show a message |

To play one, from the directory above:

```
src/cli/main.ts run samples/message.oci
```
