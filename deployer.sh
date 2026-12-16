#!/usr/bin/env bash
# Déploiement automatique, sans question : teste les clés, envoie les secrets au Worker, commit + push, puis diagnostic.
# Usage (depuis le dossier du projet) :  bash deployer.sh
cd "$(dirname "$0")" || exit 1
exec bash termux-ia-telegram.sh --auto
