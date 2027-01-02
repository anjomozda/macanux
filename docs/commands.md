# Commands

<!-- Written by `npm run docs`. Change the commands, not this page. -->

Macanux has 122 commands, not counting the ones nobody talks about.
Inside the terminal, `help` lists them, `man <command>` explains one of them completely, and
`help --all` shows their aliases.

## system

The machine itself.

| Command | What it does | Try | Since |
| --- | --- | --- | --- |
| `about` | what this is and who made it | `about` | 0.1.0 |
| `achievements [options]` | see what you have been up to | `achievements` | 0.1.0 |
| `alias [name=command...]` | give a command a shorter name | `alias gs='grep -rn'` | 0.1.0 |
| `cal [options] [month] [year]` | show a calendar | `cal` | 0.1.0 |
| `changelog [count]` | see what has changed lately | `changelog` | 0.1.0 |
| `clear` | clear the screen | `clear` | 0.1.0 |
| `date [options] [+format]` | print the date and time | `date` | 0.1.0 |
| `echo [options] [text...]` | print text | `echo "Hello, $USER"` | 0.1.0 |
| `env` | list the environment variables | `env` | 0.1.0 |
| `exit [status]` | leave this terminal tab | `exit` | 0.1.0 |
| `export [name=value...]` | set an environment variable | `export NAME=Macan` | 0.1.0 |
| `false` | do nothing, unsuccessfully | `false \|\| echo "plan B"` | 0.1.0 |
| `fullscreen` | fill the whole screen, or stop doing so | `fullscreen` | 0.1.0 |
| `help [topic]` | show what you can do here | `help` | 0.1.0 |
| `history [options] [count]` | show what you typed before | `history 10` | 0.1.0 |
| `hostname` | print the name of this machine | `hostname` | 0.1.0 |
| `man [options] [command]` | read the manual page of a command | `man ls` | 0.1.0 |
| `neofetch` | show the machine from its best side | `neofetch` | 0.1.0 |
| `reboot` | restart the machine | `reboot` | 0.1.0 |
| `reset [options]` | set the terminal back to a clean state | `reset` | 0.1.0 |
| `roadmap [version]` | see what is planned for this machine | `roadmap` | 0.1.0 |
| `settings [options] [name] [value]` | change how the machine looks and behaves | `settings` | 0.1.0 |
| `shutdown` | switch the machine off | `shutdown` | 0.1.0 |
| `sleep [duration]` | put the machine to sleep, or wait | `sleep` | 0.1.0 |
| `source <file>` | run the lines of a file in this shell | `source ~/.bashrc` | 0.1.0 |
| `sudo [command...]` | ask the administrator to do something | `sudo cat /etc/shadow` | 0.1.0 |
| `sysinfo` | print facts about the browser and the disk | `sysinfo` | 0.1.0 |
| `theme [name]` | change the colour of the phosphor | `theme` | 0.1.0 |
| `time [command...]` | print the time, or measure a command | `time` | 0.1.0 |
| `true` | do nothing, successfully | `true && echo "it worked"` | 0.1.0 |
| `unalias [options] [name...]` | remove an alias | `alias x=ls && unalias x` | 0.1.0 |
| `uname [options]` | print the name of the system | `uname` | 0.1.0 |
| `unset <name...>` | remove a variable | `unset NAME` | 0.1.0 |
| `uptime [options]` | print how long the machine has been awake | `uptime` | 0.1.0 |
| `version` | print the version of Macanux | `version` | 0.1.0 |
| `which <name...>` | show what a name stands for | `which ls` | 0.1.0 |
| `whoami` | print who you are | `whoami` | 0.1.0 |

## filesystem

Files and directories.

| Command | What it does | Try | Since |
| --- | --- | --- | --- |
| `backup [file]` | pack the whole disk into one file | `backup` | 0.1.0 |
| `cd [directory]` | go to another directory | `cd ~/Documents` | 0.1.0 |
| `chmod <mode> <file...>` | change who may read, write or run a file | `chmod +x Projects/hello/hello.sh` | 0.1.0 |
| `cp [options] <source...>` | copy files and directories | `cp welcome.txt copy.txt` | 0.1.0 |
| `df [options]` | show how full the disk is | `df` | 0.2.0 |
| `diff [options] <old> <new>` | show what is different in two files | `diff /etc/hostname /etc/motd` | 0.2.0 |
| `download <file...>` | save a file to your real computer | `download welcome.txt` | 0.1.0 |
| `du [options] [path...]` | show what takes up the space | `du` | 0.2.0 |
| `file [options] <file...>` | find out what a file really is | `file welcome.txt` | 0.2.0 |
| `find [path and tests...]` | search for files by name, type or size | `find ~ -name "*.txt"` | 0.1.0 |
| `ls [options] [path...]` | list files and directories | `ls` | 0.1.0 |
| `mkdir [options] <directory...>` | create a directory | `mkdir ideas` | 0.1.0 |
| `mv [options] <source...>` | move or rename files and directories | `mv welcome.txt hello.txt` | 0.1.0 |
| `pwd` | print where you are | `pwd` | 0.1.0 |
| `restore [options] [file]` | bring back a backup | `restore` | 0.1.0 |
| `rm [options] <path...>` | remove files and directories | `touch old.txt && rm old.txt` | 0.1.0 |
| `rmdir <directory...>` | remove an empty directory | `mkdir box && rmdir box` | 0.1.0 |
| `sha256sum [options] [file...]` | prove that nothing has changed | `sha256sum welcome.txt` | 0.2.0 |
| `stat [options] <file...>` | tell everything there is to know about a file | `stat welcome.txt` | 0.2.0 |
| `touch <file...>` | create an empty file, or make one look fresh | `touch notes.txt` | 0.1.0 |
| `trash [action] [entry...]` | look through the things you removed | `trash` | 0.1.0 |
| `tree [options] [directory]` | draw a directory as a tree | `tree` | 0.1.0 |
| `upload [directory]` | bring files from your real computer | `upload ~/Downloads` | 0.1.0 |

## text

Reading and slicing text.

| Command | What it does | Try | Since |
| --- | --- | --- | --- |
| `cat [options] [file...]` | print files | `cat welcome.txt` | 0.1.0 |
| `cut [options] [file...]` | take columns out of text | `cut -d , -f 1,3 ~/Documents/groceries.csv` | 0.2.0 |
| `fold [options] [file...]` | break long lines | `fortune \| fold -s -w 30` | 0.2.0 |
| `grep [options] <pattern> [file...]` | find lines that match a pattern | `grep cat welcome.txt` | 0.1.0 |
| `head [options] [file...]` | print the first lines | `head -3 welcome.txt` | 0.1.0 |
| `less [file...]` | read a long text page by page | `less welcome.txt` | 0.1.0 |
| `nano <file>` | edit a text file | `nano notes.txt` | 0.1.0 |
| `nl [options] [file...]` | put a number in front of every line | `nl welcome.txt` | 0.2.0 |
| `paste [options] [file...]` | put files next to each other | `seq 6 \| paste - - -` | 0.2.0 |
| `rev [file...]` | turn every line around | `echo nacam \| rev` | 0.2.0 |
| `sort [options] [file...]` | put lines in order | `sort Documents/ideas.txt` | 0.1.0 |
| `tac [file...]` | print lines from the last to the first | `tac /var/log/cat.log` | 0.2.0 |
| `tail [options] [file...]` | print the last lines | `tail -2 /var/log/cat.log` | 0.1.0 |
| `tee [options] [file...]` | write down what passes by | `ls / \| tee list.txt` | 0.2.0 |
| `tr [options] <set> [replacement]` | replace characters by other characters | `echo meow \| tr a-z A-Z` | 0.2.0 |
| `uniq [options] [file]` | drop lines that repeat the one before | `sort -t , -k 3 Documents/groceries.csv \| uniq -c` | 0.1.0 |
| `wc [options] [file...]` | count lines, words and characters | `wc welcome.txt` | 0.1.0 |

## utilities

Everyday tools.

| Command | What it does | Try | Since |
| --- | --- | --- | --- |
| `calc [expression...]` | work something out | `calc 2 * (3 + 4)` | 0.2.0 |
| `calendar [date]` | walk through days, weeks and months | `calendar` | 0.3.0 |
| `coinflip [times]` | let a coin decide | `coinflip` | 0.2.0 |
| `convert [options] [what...]` | turn miles into kilometres, and more | `convert 5 mi km` | 0.2.0 |
| `dice [throw...]` | roll any dice you can write down | `dice` | 0.2.0 |
| `notes [options] [name...]` | write down everything else | `notes fish recipes` | 0.3.0 |
| `notify [options] [text...]` | get your own attention | `notify "the tea is ready"` | 0.3.0 |
| `random [options] [choice...]` | pick a number, or one of several things | `random 1 6` | 0.2.0 |
| `seq [options] <first step last...>` | count, forwards or backwards | `seq 5` | 0.2.0 |
| `timer [options] [duration] [name...]` | count down, even while you are away | `timer 10m tea` | 0.3.0 |
| `todo [options] [task...]` | remember what has to be done | `todo buy tuna` | 0.3.0 |

## developer

Developer tools.

| Command | What it does | Try | Since |
| --- | --- | --- | --- |
| `ascii [character...]` | the table everybody forgets | `ascii` | 0.2.0 |
| `base64 [options] [file]` | encode and decode Base64 | `echo hello \| base64` | 0.2.0 |
| `binary [options] [value...]` | speak in ones and zeros | `binary 42` | 0.2.0 |
| `decimal [options] [number...]` | bring numbers back to earth | `decimal 0xff` | 0.2.0 |
| `hex [options] [file or number...]` | show the bytes behind everything | `hex 255` | 0.2.0 |
| `json [options] [file] [path]` | make JSON readable, small or useful | `echo '{"cat":"Macan","lives":9}' \| json` | 0.2.0 |
| `lorem [options] [paragraphs]` | fill a page with the thoughts of a cat | `lorem` | 0.2.0 |
| `timestamp [options] [when...]` | translate between dates and numbers | `timestamp` | 0.2.0 |
| `urldecode [options] [text...]` | make addresses readable again | `urldecode black%20cat` | 0.2.0 |
| `urlencode [options] [text...]` | make text safe for addresses | `urlencode "black cat"` | 0.2.0 |
| `uuid [options] [count]` | make an identifier nobody else has | `uuid` | 0.2.0 |

## macan

The cat.

| Command | What it does | Try | Since |
| --- | --- | --- | --- |
| `catnip` | open the jar, and stand back | `catnip` | 0.2.0 |
| `feed [food]` | give the cat something to eat | `feed fish` | 0.1.0 |
| `lives [number]` | see which of his nine lives you know about | `lives` | 0.1.0 |
| `macan` | see how the cat is doing | `macan` | 0.1.0 |
| `meow [message...]` | say something in his language | `meow` | 0.1.0 |
| `mood [options]` | find out why he looks at you like that | `mood` | 0.2.0 |
| `nap` | send the cat to bed | `nap` | 0.1.0 |
| `pet [whom]` | pet the cat | `pet` | 0.1.0 |
| `play [toy]` | play with the cat | `play` | 0.1.0 |
| `purr` | put the cat to use as background noise | `purr` | 0.2.0 |
| `wake` | wake the cat up | `nap && wake` | 0.1.0 |

## fun

Things without a purpose.

| Command | What it does | Try | Since |
| --- | --- | --- | --- |
| `banner [options] [text...]` | write in very large letters | `banner meow` | 0.2.0 |
| `coffee` | brew a cup, unless the machine is a teapot | `coffee` | 0.2.0 |
| `cowsay [options] [text...]` | let a cow say it, or the cat | `cowsay hello, human` | 0.2.0 |
| `fortune [file]` | print a piece of questionable wisdom | `fortune` | 0.1.0 |
| `joke` | tell one | `joke` | 0.2.0 |
| `magic8ball [question...]` | ask any question, get some answer | `magic8ball should I deploy on a Friday?` | 0.2.0 |
| `matrix [options]` | watch it rain | `matrix` | 0.1.0 |
| `quote [word...]` | say something worth remembering | `quote` | 0.2.0 |
| `snow [options]` | let it snow | `snow` | 0.2.0 |
| `stars [options]` | fly through space | `stars` | 0.2.0 |

## games

Games.

| Command | What it does | Try | Since |
| --- | --- | --- | --- |
| `minesweeper [level]` | find the sleeping cats, and do not wake them | `minesweeper` | 0.3.0 |
| `snake [level]` | a cat that gets longer with every fish | `snake` | 0.1.0 |
