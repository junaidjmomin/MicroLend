#!/bin/bash
# MicroLend — Start all 3 services for local development

echo "🚀 Starting MicroLend development servers..."

# Start backend
echo "▶ Starting backend on :3001"
cd backend && node server.js &
BACKEND_PID=$!

# Start frontend
echo "▶ Starting frontend on :3000"
cd ../frontend && npm run dev &
FRONTEND_PID=$!

echo ""
echo "✅ MicroLend is running:"
echo "  Frontend:  http://localhost:3000"
echo "  Backend:   http://localhost:3001"
echo ""
echo "Press Ctrl+C to stop all services"

# Cleanup on exit
trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; echo 'Stopped.'" EXIT
wait
