package main

import (
	"fmt"
	"io"
	"os"
)

const usage = "Usage: cokit [--help | --version]"

func run(args []string, out, errOut io.Writer) int {
	switch {
	case len(args) == 0 || (len(args) == 1 && (args[0] == "--help" || args[0] == "-h")):
		fmt.Fprintln(out, usage)
	case len(args) == 1 && args[0] == "--version":
		fmt.Fprintln(out, "cokit dev")
	default:
		fmt.Fprintln(errOut, usage)
		return 2
	}
	return 0
}

func main() {
	os.Exit(run(os.Args[1:], os.Stdout, os.Stderr))
}
