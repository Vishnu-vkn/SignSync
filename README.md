<div align="center">

# 🤟 SignSync

### Real-time sign language translation, built right into your video calls.

**ASL ⇄ ISL · Sign → Text · Text → Sign · Peer-to-peer video**

<br/>

![Next.js](https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![TensorFlow](https://img.shields.io/badge/TensorFlow.js-FF6F00?style=for-the-badge&logo=tensorflow&logoColor=white)
![MediaPipe](https://img.shields.io/badge/MediaPipe-0097A7?style=for-the-badge&logo=google&logoColor=white)
![WebRTC](https://img.shields.io/badge/WebRTC-333333?style=for-the-badge&logo=webrtc&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)

<br/>

| 🎯 **99.1%** | 🎯 **98.5%** | ⚡ **< 50 ms** | 🎥 **24–28 FPS** |
|:---:|:---:|:---:|:---:|
| ASL test accuracy | ISL test accuracy | end-to-end detection latency | live video with detection on |

</div>

---

## 📖 Table of Contents

- [Why SignSync?](#-why-signsync)
- [Features](#-features)
- [How It Works](#-how-it-works)
- [Performance](#-performance)
- [Tech Stack](#-tech-stack)
- [Getting Started](#-getting-started)
- [Project Structure](#-project-structure)
- [Team](#-team)
- [Publications](#-publications)
- [Acknowledgements](#-acknowledgements)

---

## 💡 Why SignSync?

Sign language isn't universal. **American Sign Language (ASL)** and **Indian Sign Language (ISL)** are as different from each other as English and Hindi, so two Deaf signers from different regions can struggle to understand each other, and most hearing people can't follow either.

Most existing tools recognise **one** sign language, need **special gloves or sensors**, or are too slow for a **live conversation**.

**SignSync runs in the browser.** Open a video call and the app recognises your signs from an ordinary webcam, then shows them as live captions to the person on the other end. No extra hardware and no installs.

---

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

### 🖐️ Real-time Sign Recognition
MediaPipe Hands tracks **21 3D hand landmarks** per frame. The hand is cropped out of the frame and classified by a CNN running in the browser.

</td>
<td width="50%" valign="top">

### 🔁 Bi-directional Conversion
**Sign → Text:** captions appear over the video as you sign.<br/>
**Text → Sign:** type a message and the other person sees it as sign images.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🌐 ASL & ISL Support
You can switch between the ASL and ISL models during a call. Each model covers **24 alphabet classes**, and the previous model is unloaded from memory when you switch.

</td>
<td width="50%" valign="top">

### 🎯 Personalised Calibration
Calibrate individual signs to your own hand shape and signing style, so recognition works better for you.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 📹 Peer-to-peer Video Calling
Calls run over **WebRTC**, with AI overlays drawn on a canvas layer above the video. Hand landmarks are shown on screen, so you can see whether you're being tracked.

</td>
<td width="50%" valign="top">

### 🛡️ Confidence Gating
A caption only appears when the model's confidence is above a set threshold. Partly hidden hands and empty frames are ignored instead of producing wrong letters.

</td>
</tr>
</table>

---

## ⚙️ How It Works

```
 📷 Webcam ──▶ 🖐️ MediaPipe Hands ──▶ ✂️ Crop hand ──▶ 🧠 CNN (ASL / ISL)
                  (21 landmarks)        (28×28 gray)       (TensorFlow.js)
                                                                  │
                                                                  ▼
 📡 WebRTC call ◀── 💬 Live caption ◀── 🎚️ Confidence check ◀─────┘
```

1. **Capture:** the webcam stream is read frame by frame in the browser.
2. **Detect:** MediaPipe finds the hand and returns 21 normalised landmarks.
3. **Crop:** the landmarks give a bounding box, and the hand region is cropped and turned into a 28×28 grayscale image.
4. **Classify:** a lightweight CNN (Conv 64 → 128 → 256, BatchNorm, Dense 512, Dropout 0.5) predicts the sign.
5. **Gate:** low-confidence predictions are dropped.
6. **Display:** the recognised sign is shown as a caption on the video call.

---

## 📊 Performance

### Model accuracy (held-out test sets)

| Metric | 🇺🇸 ASL Model | 🇮🇳 ISL Model |
|---|:---:|:---:|
| Dataset | Sign Language MNIST (Kaggle) | Indian Sign Language (Kaggle) |
| Classes | 24 | 24 |
| Test samples | 7,172 | 6,000 |
| **Test accuracy** | **99.1%** | **98.5%** |
| Precision / Recall / F1 | 0.991 / 0.991 / 0.991 | 0.985 / 0.984 / 0.984 |
| Inference time (TF.js) | 14 ms | 16 ms |
| Model size | 12 MB | 12 MB |

### Real-time pipeline

| Metric | Measured | Target |
|---|:---:|:---:|
| 🎥 Video frame rate | 24–28 FPS | ≥ 20 FPS |
| 🖐️ MediaPipe latency | 20–30 ms | ≤ 50 ms |
| 🧠 Inference time | 12–18 ms | ≤ 30 ms |
| ⚡ **Total detection latency** | **35–50 ms** | ≤ 80 ms |
| 📦 Model load time | 1.8–2.5 s | ≤ 5 s |
| 💾 Memory per model | ~12 MB | ≤ 50 MB |

> ✅ Every metric met its target. Captions keep up with a natural signing pace.

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 15 (App Router) |
| **Language** | TypeScript |
| **Styling** | Tailwind CSS · ShadCN UI |
| **Hand tracking** | MediaPipe Hands |
| **ML inference** | TensorFlow.js (in-browser CNN) |
| **Model training** | TensorFlow / Keras, using Kaggle datasets |
| **Video** | WebRTC + getUserMedia |
| **Backend** | Firebase (Auth & Firestore) |
| **AI** | Google Genkit |
| **Testing** | Jest · React Testing Library · Chrome Performance Profiler |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 18 or newer
- A **webcam**
- A modern browser (Chrome or Edge recommended)
- A **Firebase project** with Authentication and Firestore turned on

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/<your-username>/signsync.git
cd signsync

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

### Environment variables

Before you run the app, create a file named `.env.local` in the project root and add your Firebase config (Firebase Console → Project settings → Your apps) and your Gemini API key for Genkit:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
GEMINI_API_KEY=your_gemini_api_key
```

> ⚠️ Never commit `.env.local`. It's listed in `.gitignore` by default.

Open **[http://localhost:3000](http://localhost:3000)** and allow camera access when the browser asks.

### Quick test

1. Open the app in **two browser tabs** or on two devices.
2. Join the **same room** in both.
3. Turn on **Sign Detection**, choose **ASL** or **ISL**, and start signing.

---

## 📁 Project Structure

```
signsync/
├── src/
│   ├── app/            # Next.js App Router pages & API routes
│   ├── components/     # UI components (VideoCall, overlays, ShadCN)
│   ├── hooks/          # useHandTracking and other custom hooks
│   ├── lib/            # Model loading, preprocessing, Firebase config
│   └── ai/             # Genkit flows
├── public/
│   └── models/         # TF.js ASL & ISL models
```

> Edit this tree so it matches your actual folders.

---

## 👥 Team

<div align="center">

Built at **St. Thomas College of Engineering and Technology, Mattannur**<br/>
Department of Computer Science & Engineering · Academic Year 2025–26

| Member | Contribution |
|---|---|
| **Abhinav KP** | UI & video communication · Cross-language translation |
| **Saran Scaria** | Gesture capture & frame processing · Output generation |
| **Sayanth S** | Feature detection & extraction · Admin management |
| **Vishnu Vinodan** | Sign recognition models · Database & model management |

**Guided by:** Mr. Jithin S, Assistant Professor, Dept. of CSE

</div>

---

## 📄 Publications

- **Conference:** Abhinav KP, Saran Scaria, Sayanth S, Vishnu Vinodan. *"Cross-Sign Language Translation System."* Second National Conference on Recent Advancements in Engineering and Technology (**RAET'26**), Kannur, March 2026.
- **Journal:** Abhinav KP, Saran Scaria, Sayanth S, Vishnu Vinodan. *"Cross-Sign Language Translation System."* International Journal of Novel Research and Development (**IJNRD**), vol. 11, no. 3, March 2026.

---

## 🙏 Acknowledgements

- [MediaPipe](https://developers.google.com/mediapipe) for hand landmark detection
- [TensorFlow.js](https://www.tensorflow.org/js) for in-browser inference
- [Sign Language MNIST](https://www.kaggle.com/datasets/datamunge/sign-language-mnist) and the Indian Sign Language datasets on Kaggle
- The Deaf and hard-of-hearing community, who inspired this project 💙

---

<div align="center">

**Made with 🤟 to make communication accessible for everyone.**

⭐ If you find SignSync useful, star the repo!

</div>
