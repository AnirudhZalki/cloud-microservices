#!/bin/bash

# ==========================================================================
# Synapse Microservices - Local Orchestration Script (Unix / macOS)
# ==========================================================================

# Colors
CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

clear
echo -e "${CYAN}==========================================================${NC}"
echo -e "${CYAN}     ⚡ SYNAPSE: MICROSERVICES LOCAL ORCHESTRATOR ⚡${NC}"
echo -e "${CYAN}==========================================================${NC}"
echo ""

# 1. Dependency Validation
if ! [ -x "$(command -v node)" ]; then
  echo -e "${RED}[ERROR] Node.js is not installed.${NC}" >&2
  echo -e "${YELLOW}Please download and install Node.js from https://nodejs.org/${NC}"
  exit 1
fi

echo -e "${YELLOW}[1/3] Validating service dependencies...${NC}"

if [ ! -d "auth-service/node_modules" ] || [ ! -d "catalog-service/node_modules" ] || [ ! -d "order-service/node_modules" ]; then
  echo -e "${YELLOW}Installing dependencies. Please stand by...${NC}"
  npm install --prefix auth-service &
  npm install --prefix catalog-service &
  npm install --prefix order-service &
  wait
  echo -e "${GREEN}✅ Dependencies successfully bootstrapped!${NC}"
else
  echo -e "${GREEN}✅ All dependencies present. Skipping npm install.${NC}"
fi

# Trap exits to kill background processes cleanly
trap "kill 0" EXIT

# 2. Spawn Background Services
echo ""
echo -e "${YELLOW}[2/3] Launching background services...${NC}"

echo -e " -> Starting ${GREEN}Auth-Service${NC} on port 5001..."
npm start --prefix auth-service &

echo -e " -> Starting ${CYAN}Catalog-Service${NC} on port 5002..."
npm start --prefix catalog-service &

echo -e " -> Starting ${RED}Order-Service${NC} on port 5003..."
npm start --prefix order-service &

sleep 2

# 3. Open UI
echo ""
echo -e "${YELLOW}[3/3] Launching Synapse Dashboard...${NC}"

# Cross-platform open command discovery
if [ -x "$(command -v xdg-open)" ]; then
  xdg-open frontend/index.html &
elif [ -x "$(command -v open)" ]; then
  open frontend/index.html &
else
  echo -e "${RED}[WARNING] Could not automatically launch your browser.${NC}"
  echo -e "Please manually open: ${YELLOW}frontend/index.html${NC} in your browser."
fi

echo ""
echo -e "${GREEN}🚀 Synapse Engine is now fully operational!${NC}"
echo -e "Press ${RED}[Ctrl+C]${NC} inside this terminal to terminate all background microservices."
echo -e "${CYAN}==========================================================${NC}"

# Keep script running to capture traps
wait
