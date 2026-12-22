#!/usr/bin/env bash
# art/office/run.sh <args>: build + args, quiet log. GPU jobs should be started through tools/gpu.sh
cd "$(dirname "$0")"; blender -b -P build.py -- "$@" > out/last.log 2>&1; r=$?
grep -E "\[kit\]|\[office\]|Error|error|Traceback|line [0-9]+|WARN" out/last.log | grep -vE "INFO|denoise changed" | head -${LINES_MAX:-40}; exit $r
