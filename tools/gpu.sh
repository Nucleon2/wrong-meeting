#!/usr/bin/env bash
# Queue GPU work so Blender, image generation and voice never fight over 16 GB.
exec flock /tmp/wrong-meeting-gpu.lock "$@"
