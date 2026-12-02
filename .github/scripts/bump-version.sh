#!/usr/bin/env bash
set -euo pipefail

current=$(sed -n 's/^version = "\([0-9.]*\)"$/\1/p' Cargo.toml)
[[ $current =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]
IFS=. read -r major minor patch <<< "$current"
next="$major.$minor.$((patch + 1))"

for manifest in Cargo.toml crates/*/Cargo.toml; do
  grep -Fxq "version = \"$current\"" "$manifest"
  sed -i "s/^version = \"$current\"$/version = \"$next\"/" "$manifest"
done
cargo update --workspace >&2
npm version "$next" --prefix frontend --no-git-tag-version >&2
sed -i "s|czyt/rclone-backup:$current|czyt/rclone-backup:$next|g" README.md docker-compose.yml
printf '%s\n' "$next"
