package main

import (
	"bytes"
	"testing"
)

func TestRun(t *testing.T) {
	for _, tc := range []struct {
		args           []string
		code           int
		stdout, stderr string
	}{
		{nil, 0, usage + "\n", ""},
		{[]string{"--help"}, 0, usage + "\n", ""},
		{[]string{"-h"}, 0, usage + "\n", ""},
		{[]string{"--version"}, 0, "cokit dev\n", ""},
		{[]string{"unknown"}, 2, "", usage + "\n"},
		{[]string{"--version", "extra"}, 2, "", usage + "\n"},
	} {
		var out, errs bytes.Buffer
		code := run(tc.args, &out, &errs)
		if code != tc.code || out.String() != tc.stdout || errs.String() != tc.stderr {
			t.Errorf("run(%q) returned %d, stdout %q, stderr %q", tc.args, code, out.String(), errs.String())
		}
	}
}
