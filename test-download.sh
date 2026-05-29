#!/bin/bash

echo "🔍 Testing archive download functionality..."

# Test if server is running
echo "1. Testing server connection:"
curl -s -I http://localhost:3000 | head -1

echo ""
echo "2. Testing archives API:"
curl -s http://localhost:3000/api/archives | jq '.archives[0].filename' 2>/dev/null || echo "No archives or jq not available"

echo ""
echo "3. Testing specific archive download:"
FILENAME=$(curl -s http://localhost:3000/api/archives | grep -o '"filename":"[^"]*"' | head -1 | cut -d'"' -f4)

if [ -n "$FILENAME" ]; then
    echo "Testing download of: $FILENAME"
    
    echo "  - Testing content endpoint:"
    curl -s "http://localhost:3000/api/archives/$FILENAME/content" | head -3
    
    echo ""
    echo "  - Testing download endpoint:"
    curl -s -I "http://localhost:3000/api/archives/$FILENAME/download" | head -3
    
    echo ""
    echo "  - Testing actual download:"
    curl -s "http://localhost:3000/api/archives/$FILENAME/download" -o "/tmp/test-$FILENAME"
    if [ -f "/tmp/test-$FILENAME" ]; then
        echo "    ✅ Download successful! File size: $(wc -c < "/tmp/test-$FILENAME") bytes"
        rm "/tmp/test-$FILENAME"
    else
        echo "    ❌ Download failed"
    fi
else
    echo "No archive files found to test"
fi

echo ""
echo "4. Checking archives directory:"
ls -la archives/ 2>/dev/null || echo "Archives directory not found"
