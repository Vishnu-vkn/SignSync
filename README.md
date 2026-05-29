# SignSync

SignSync is an AI-powered video calling application designed for sign language users, supporting American Sign Language (ASL) and Indian Sign Language (ISL). It features real-time sign detection, transcription, and personalized gesture calibration.

## Features

- **Real-time Sign Recognition**: Uses MediaPipe for hand tracking and custom gesture logic.
- **Bi-directional Conversion**: Convert signs to text or text to sign images during calls.
- **Personalized Calibration**: Calibrate specific signs to improve accuracy for your unique hand shape.
- **WebRTC Video Calling**: Peer-to-peer video calls with integrated AI overlays.

## Getting Started

To run the project locally:

1. Install dependencies: `npm install`
2. Start the development server: `npm run dev`
3. Open [http://localhost:3000](http://localhost:3000) in your browser.

## How to push to GitHub

To push this project to your own GitHub repository, follow these steps in your terminal:

1. Initialize git: `git init`
2. Add all files: `git add .`
3. Commit changes: `git commit -m "Initial commit"`
4. Create a new repository on GitHub.
5. Link your local repo to GitHub: `git remote add origin <your-repo-url>`
6. Push your code: `git push -u origin main`

## Tech Stack

- **Framework**: Next.js 15
- **Language**: TypeScript
- **Styling**: Tailwind CSS & ShadCN UI
- **Backend**: Firebase (Auth & Firestore)
- **AI**: Google Genkit & MediaPipe