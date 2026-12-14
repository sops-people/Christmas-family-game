#!/bin/bash
# Double-click this file on a Mac to start the game and open the TV screen.
cd "$(dirname "$0")"
(sleep 1.5 && open "http://localhost:8080/tv") &
python3 server.py
