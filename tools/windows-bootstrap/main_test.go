package main

import (
	"archive/zip"
	"bytes"
	"os"
	"path/filepath"
	"testing"
)

func makeZip(t *testing.T, name string) []byte {
	t.Helper()
	var b bytes.Buffer
	z := zip.NewWriter(&b)
	w, e := z.Create(name)
	if e != nil {
		t.Fatal(e)
	}
	w.Write([]byte("test"))
	if e = z.Close(); e != nil {
		t.Fatal(e)
	}
	return b.Bytes()
}
func TestPayload(t *testing.T) {
	d := t.TempDir()
	if e := unpack(payload, d); e != nil {
		t.Fatal(e)
	}
	for _, p := range []string{"BUILD-WINDOWS.cmd", "package.json", "src/main.cjs", "src/index.html"} {
		if _, e := os.Stat(filepath.Join(d, p)); e != nil {
			t.Fatal(e)
		}
	}
}
func TestRejectUnsafe(t *testing.T) {
	for _, n := range []string{"../outside", "/absolute", "C:/file", "dir\\file"} {
		if e := unpack(makeZip(t, n), t.TempDir()); e == nil {
			t.Fatalf("accepted %q", n)
		}
	}
}
func TestRejectOverwrite(t *testing.T) {
	d := t.TempDir()
	b := makeZip(t, "existing.txt")
	if e := unpack(b, d); e != nil {
		t.Fatal(e)
	}
	if e := unpack(b, d); e == nil {
		t.Fatal("overwrote existing file")
	}
}
