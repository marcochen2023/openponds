#!/bin/bash
# Open Ponds Installation Script for Unix/Linux/macOS

set -e

echo "🌊 Open Ponds Installation Script"
echo "================================"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Check Node.js
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js not found${NC}"
    echo -e "${YELLOW}   Please install Node.js v18+: https://nodejs.org${NC}"
    exit 1
fi

NODE_VERSION=$(node --version)
echo -e "${GREEN}✅ Node.js version: $NODE_VERSION${NC}"

# Check npm
NPM_VERSION=$(npm --version)
echo -e "${GREEN}✅ npm version: $NPM_VERSION${NC}"

# Install dependencies
echo -e "\n${CYAN}📦 Installing dependencies...${NC}"
npm install

# Build
echo -e "\n${CYAN}🔨 Building TypeScript...${NC}"
npm run build

# Create data directory
DATA_DIR="$HOME/.openponds"
mkdir -p "$DATA_DIR"
echo -e "${GREEN}✅ Created data directory: $DATA_DIR${NC}"

# Copy SKILL.md to OpenClaw
OPENCLAW_SKILLS="$HOME/.openclaw/skills/openponds"
mkdir -p "$OPENCLAW_SKILLS"
cp ../SKILL.md "$OPENCLAW_SKILLS/"
echo -e "${GREEN}✅ SKILL.md installed to OpenClaw${NC}"

echo -e "\n${GREEN}✨ Installation complete!${NC}"
echo -e "\n${CYAN}🚀 Quick Start:${NC}"
echo -e "   Start bootstrap: ${WHITE}npm run bootstrap${NC}"
echo -e "   Start node:      ${WHITE}npm start${NC}"
echo -e "   API endpoint:    ${WHITE}http://localhost:3000${NC}"
echo -e "   Dashboard:       ${WHITE}http://localhost:3000${NC}"
