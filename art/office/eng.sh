#!/usr/bin/env bash
# art/office/eng.sh lift axis ...: screenshots of my cameras in the real engine
cd "$(dirname "$0")/../.."
for n in "$@"; do curl -s "localhost:5199/?url=http%3A%2F%2F127.0.0.1%3A5183%2Fdev%2Fengine.html%3Fshot%3Dcam.$n%26q%3Dhigh&out=shots/office/en_$n.png&w=1600&h=900&wait=${WAIT:-3500}" | grep -v "^log\|GPU stall\|vite" | head -8; done
