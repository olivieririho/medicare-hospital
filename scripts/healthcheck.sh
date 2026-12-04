#!/bin/bash

echo "===== MEDICARE SYSTEM HEALTH CHECK ====="

echo "Hostname:"
hostname

echo "Current user:"
whoami

echo "Memory:"
free -h

echo "Disk:"
df -h /

echo "IP address:"
hostname -I

echo "System uptime:"
uptime

echo "===== HEALTH CHECK COMPLETED ====="
