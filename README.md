# Lara — Self-Driving Simulator

**Lara** is a self-driving car simulation project that combines a physical Arduino-based vehicle with a modern, real-time web dashboard inspired by in-car systems.  
---

## Overview

The system is split into two main parts:

1. **Embedded vehicle control (Arduino)**
   - Line-following using infrared sensors
   - Obstacle detection and braking
   - Traffic signal awareness (red / green)
   - Speed regulation and decision logic

2. **Dashboard & visualization (React / Next.js)**
   - Live vehicle simulation
   - Speed, signal, and driving state display
   - Interactive map with routing, distance, and ETA
   - Scenario control and telemetry tuning
     
---

## Features

### Vehicle (Arduino)
- Line following using **3× TCRT5000 IR sensors**
- Right-lane bias control logic
- Obstacle detection via distance sensor
- Full stop on red signal or near obstacle
- Gradual slowdown when approaching obstacles
- Motor control using **TB6612FNG driver**
- Designed for Arduino Uno

### Dashboard (Web)
- Real-time driving visualization
- Speed, gear state, and signal status
- Manual vs automatic scenario modes
- Integrated navigation map
  - Route drawing
  - Distance calculation
  - ETA estimation
  - Turn-by-turn preview
- Clean, light-mode UI inspired by modern vehicle dashboards
- Responsive layout for large and small screens

---

## Tech Stack

### Hardware
- Arduino Uno
- TB6612FNG motor driver
- TCRT5000 infrared line sensors (×3)
- DC motors + chassis
- Ultrasonic or distance sensor

### Software
- **Frontend:** React, Next.js, TypeScript
- **Styling:** Tailwind CSS
- **Mapping:** Mapbox GL JS + Directions API
- **Embedded:** Arduino (C/C++)

---

## Project Structure

```
Driving_Simulator/
├── arduino/
│   └── self_driving_car.ino
├── car-dash/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   └── api/
│   ├── public/
│   └── package.json
├── docs/
│   └── project_report.pdf
└── README.md
```

---

The manual includes:
- Problem statement and objectives
- Hardware design and wiring explanation
- Control logic and algorithms
- Dashboard design rationale
- Limitations and future work

---

## Running the Dashboard

### 1. Install dependencies
```bash
cd car-dash
npm install
```

### 2. Environment variables
Create a file called `.env.local` in `car-dash/`:

```env
NEXT_PUBLIC_MAPBOX_TOKEN=your_mapbox_token
MAPBOX_TOKEN=your_mapbox_token
```

### 3. Start development server
```bash
npm run dev
```

Open:
```
http://localhost:3000
```

---

## Arduino Setup

1. Open the Arduino sketch in `arduino/self_driving_car.ino`
2. Connect:
   - TCRT5000 sensors to analog pins
   - TB6612FNG motor driver to digital + PWM pins
3. Upload to Arduino Uno
4. Place the vehicle on a two-lane track with clear road boundaries
   
---

## Limitations

- Traffic signal detection is scenario-based, not vision-based.
- Navigation assumes typical driving conditions and does not account for live traffic.

---

## Future Improvements

- Serial communication between Arduino and dashboard
- Real-time telemetry streaming
- Vision-based lane detection
- Trip summaries and analytics
- Multi-vehicle simulation

---

## License

MIT License

---

## Author

**Sara Gaire**
