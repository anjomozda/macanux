#!/bin/msh
# Run me with: ~/Projects/hello/hello.sh
echo "Hello from $HOSTNAME, $USER."
echo "There are $(ls ~ | wc -l) things in your home directory."
