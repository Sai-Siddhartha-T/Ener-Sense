#!/bin/bash
echo "🚀 Setting up EnerSense Backend..."

# Create virtual environment
python -m venv venv
source venv/bin/activate || source venv/Scripts/activate

# Upgrade pip and install dependencies
pip install --upgrade pip
pip install -r requirements.txt

# Start backend server
echo "✅ Backend setup complete! Run server with:"
echo "   source venv/bin/activate && uvicorn app.main:app --reload --port 8000"
