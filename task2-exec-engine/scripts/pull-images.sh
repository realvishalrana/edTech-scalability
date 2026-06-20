#!/usr/bin/env bash
# Pull all language sandbox images before running the service.
# Run once after cloning, or again to update images.
set -e

echo "Pulling node:20-alpine..."
docker pull node:20-alpine

echo "Pulling python:3.12-alpine..."
docker pull python:3.12-alpine

echo "All images ready."
