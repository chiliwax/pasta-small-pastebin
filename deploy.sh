#!/bin/bash

# Simple Pastebin Deployment Script
echo "🚀 Deploying Simple Pastebin..."

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
APP_DIR="/home/chiliwa/pastebin"
SERVICE_NAME="pastebin"
NGINX_SITE="pasta.chiliwa.com"

echo -e "${YELLOW}Step 1: Installing Node.js dependencies...${NC}"
cd $APP_DIR
npm install --production

echo -e "${YELLOW}Step 2: Checking permissions...${NC}"
# Ensure proper ownership
sudo chown -R chiliwa:chiliwa $APP_DIR
chmod +x $APP_DIR/server.js

echo -e "${YELLOW}Step 3: Setting up systemd service...${NC}"
sudo cp pastebin.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable $SERVICE_NAME

echo -e "${YELLOW}Step 4: Starting/Restarting the application...${NC}"
sudo systemctl stop $SERVICE_NAME 2>/dev/null || true
sudo systemctl start $SERVICE_NAME

echo -e "${YELLOW}Step 5: Checking application status...${NC}"
sleep 2
if sudo systemctl is-active --quiet $SERVICE_NAME; then
    echo -e "${GREEN}✅ Application is running${NC}"
else
    echo -e "${RED}❌ Application failed to start${NC}"
    echo "Checking logs:"
    sudo journalctl -u $SERVICE_NAME --no-pager -n 20
    exit 1
fi

echo -e "${YELLOW}Step 6: Testing local connection...${NC}"
if curl -s http://localhost:3000 > /dev/null; then
    echo -e "${GREEN}✅ Local server responding${NC}"
else
    echo -e "${RED}❌ Local server not responding${NC}"
    exit 1
fi

echo -e "${YELLOW}Step 7: Nginx configuration check...${NC}"
echo "Please update your nginx configuration with the provided example:"
echo "- Copy nginx-config-example.conf content to your nginx site config"
echo "- Remove the error_page redirects"
echo "- Test with: sudo nginx -t"
echo "- Reload with: sudo systemctl reload nginx"

echo -e "${GREEN}🎉 Deployment complete!${NC}"
echo ""
echo "Next steps:"
echo "1. Update your nginx configuration"
echo "2. Test with: sudo nginx -t"
echo "3. Reload nginx: sudo systemctl reload nginx"
echo "4. Check logs: sudo journalctl -u $SERVICE_NAME -f"
echo ""
echo "Your pastebin should be available at: https://pasta.chiliwa.com"
