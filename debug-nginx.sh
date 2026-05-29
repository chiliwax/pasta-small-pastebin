#!/bin/bash

echo "🔍 Debugging nginx configuration..."

# Check if nginx config is valid
echo "1. Testing nginx configuration:"
sudo nginx -t

echo ""
echo "2. Checking active nginx sites:"
sudo nginx -T 2>/dev/null | grep -A 20 -B 5 "pasta.chiliwa.com"

echo ""
echo "3. Looking for error_page redirects:"
sudo nginx -T 2>/dev/null | grep -n "error_page.*chiliwa.com"

echo ""
echo "4. Checking if pasta.chiliwa.com config exists:"
ls -la /etc/nginx/sites-available/ | grep pasta
ls -la /etc/nginx/sites-enabled/ | grep pasta

echo ""
echo "5. Testing local connection:"
curl -I http://localhost:3000

echo ""
echo "6. Testing through nginx:"
curl -I -H "Host: pasta.chiliwa.com" http://localhost

echo ""
echo "7. Checking nginx error logs:"
sudo tail -n 10 /var/log/nginx/error.log

echo ""
echo "🔧 To fix redirects, ensure your nginx config does NOT contain:"
echo "   error_page 404 =301 https://chiliwa.com;"
echo "   error_page 403 =301 https://chiliwa.com;"
