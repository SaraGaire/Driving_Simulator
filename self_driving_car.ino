#include <Wire.h>
#include "Adafruit_TCS34725.h"

const int STBY = 4;

const int PWMA = 5;
const int AIN1 = 7;
const int AIN2 = 8;

const int PWMB = 6;
const int BIN1 = 9;
const int BIN2 = 10;

const bool INVERT_LINE_LOGIC = false;

const int L_GUARD = 2;
const int R_IN = 3;
const int R_EDGE = 12;

const int US_TRIG = A0;
const int US_ECHO = A1;

const int OBST_STOP_CM = 20;
const int OBST_SLOW_CM = 60;

Adafruit_TCS34725 tcs(
  TCS34725_INTEGRATIONTIME_50MS,
  TCS34725_GAIN_4X
);

const int RED_DEBOUNCE_COUNT = 4;
int redCount = 0;

int baseSpeed = 125;
int minSpeed = 70;
int maxSpeed = 180;

int turnHard = 95;
int turnMedium = 60;
int turnSearch = 35;

int lastDir = +1;

const bool STOP_UNTIL_NOT_RED = true;

int readLinePin(int pin) {
  int v = digitalRead(pin);
  if (INVERT_LINE_LOGIC) v = !v;
  return v;
}

void setMotorRaw(int leftPWM, int rightPWM) {
  leftPWM = constrain(leftPWM, -255, 255);
  rightPWM = constrain(rightPWM, -255, 255);

  if (leftPWM >= 0) {
    digitalWrite(AIN1, HIGH);
    digitalWrite(AIN2, LOW);
  } else {
    digitalWrite(AIN1, LOW);
    digitalWrite(AIN2, HIGH);
    leftPWM = -leftPWM;
  }

  if (rightPWM >= 0) {
    digitalWrite(BIN1, HIGH);
    digitalWrite(BIN2, LOW);
  } else {
    digitalWrite(BIN1, LOW);
    digitalWrite(BIN2, HIGH);
    rightPWM = -rightPWM;
  }

  analogWrite(PWMA, leftPWM);
  analogWrite(PWMB, rightPWM);
}

long readUltrasonicCm() {
  digitalWrite(US_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(US_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(US_TRIG, LOW);

  unsigned long duration = pulseIn(US_ECHO, HIGH, 25000UL);
  if (duration == 0) return -1;

  long cm = duration / 58;
  if (cm <= 0 || cm > 400) return -1;
  return cm;
}

bool isRedLightDetected() {
  uint16_t r, g, b, c;
  tcs.getRawData(&r, &g, &b, &c);
  if (c < 50) return false;

  float rf = (float)r / (float)c;
  float gf = (float)g / (float)c;
  float bf = (float)b / (float)c;

  bool redDominant = (rf > gf + 0.08f) && (rf > bf + 0.08f);
  bool redStrongEnough = (rf > 0.38f);

  return redDominant && redStrongEnough;
}

int computeTurnFromLines() {
  int l = readLinePin(L_GUARD);
  int ri = readLinePin(R_IN);
  int re = readLinePin(R_EDGE);

  int turn = 0;

  if (l == 1) {
    turn = +turnHard;
    lastDir = +1;
    return turn;
  }

  if (re == 1 && ri == 0) {
    turn = -turnMedium;
    lastDir = -1;
  }
  else if (ri == 1 && re == 0) {
    turn = +turnMedium;
    lastDir = +1;
  }
  else if (re == 1 && ri == 1) {
    turn = -turnHard;
    lastDir = -1;
  }
  else {
    turn = lastDir * turnSearch;
  }

  return turn;
}

int speedFromObstacle(long cm) {
  if (cm < 0) return maxSpeed;
  if (cm <= OBST_STOP_CM) return 0;
  if (cm >= OBST_SLOW_CM) return maxSpeed;

  float t = (float)(cm - OBST_STOP_CM) / (float)(OBST_SLOW_CM - OBST_STOP_CM);
  int sp = (int)(minSpeed + t * (maxSpeed - minSpeed));
  sp = constrain(sp, 0, maxSpeed);
  return sp;
}

void setup() {
  pinMode(STBY, OUTPUT);

  pinMode(PWMA, OUTPUT);
  pinMode(AIN1, OUTPUT);
  pinMode(AIN2, OUTPUT);

  pinMode(PWMB, OUTPUT);
  pinMode(BIN1, OUTPUT);
  pinMode(BIN2, OUTPUT);

  pinMode(L_GUARD, INPUT);
  pinMode(R_IN, INPUT);
  pinMode(R_EDGE, INPUT);

  pinMode(US_TRIG, OUTPUT);
  pinMode(US_ECHO, INPUT);

  digitalWrite(STBY, HIGH);

  Wire.begin();
  tcs.begin();
}

void loop() {
  bool redNow = isRedLightDetected();

  if (redNow) redCount++;
  else redCount = 0;

  bool redStop = (redCount >= RED_DEBOUNCE_COUNT);

  if (redStop) {
    setMotorRaw(0, 0);
    delay(20);

    if (STOP_UNTIL_NOT_RED) {
      int clearCount = 0;
      while (clearCount < 6) {
        bool r = isRedLightDetected();
        if (!r) clearCount++;
        else clearCount = 0;

        setMotorRaw(0, 0);
        delay(50);
      }
      redCount = 0;
    }
    return;
  }

  long dcm = readUltrasonicCm();
  int obstacleSpeedCap = speedFromObstacle(dcm);

  if (obstacleSpeedCap == 0) {
    setMotorRaw(0, 0);
    delay(20);
    return;
  }

  int turn = computeTurnFromLines();

  int targetSpeed = baseSpeed;
  targetSpeed = min(targetSpeed, obstacleSpeedCap);
  targetSpeed = constrain(targetSpeed, 0, maxSpeed);

  int left = targetSpeed - turn;
  int right = targetSpeed + turn;

  left = constrain(left, 0, maxSpeed);
  right = constrain(right, 0, maxSpeed);

  setMotorRaw(left, right);

  delay(15);
}
