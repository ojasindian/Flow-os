# Flow OS

A phone-first personal training log PWA.

## V1
- Google sign-in with Firebase Authentication
- Workout logging and date-based workout history
- Bodyweight logging and weight history
- Progressive Web App manifest and service worker

## Deployment
This app is designed to be hosted from the repository root on GitHub Pages. Add `ojasindian.github.io` to Firebase Authentication's authorized domains before testing Google sign-in on the deployed site.

## Data
User entries are stored in Firestore under `/users/{uid}/workouts` and `/users/{uid}/weights`. Firestore rules should restrict each user to their own UID.