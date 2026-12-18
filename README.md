# NyaySetu — Claim Free Legal Aid

**Legal aid exists. NyaySetu makes it claimable.**

Live app: https://nyaysetu-4648.ai.studio/

## Problem
Free legal aid under Section 12, Legal Services Authorities Act, 1987 exists, but most eligible citizens cannot claim it — they do not know their category, the right Legal Services Authority, or the documents needed.

## Solution
A citizen types or speaks their problem in Hindi, Hinglish or English, or uploads a photo of a legal notice. Gemini extracts the facts, classifies the matter, and asks at most 4 follow-up questions. The app then checks likely Section 12 eligibility, and generates a filled DLSA application preview, a document checklist, and a What Happens Next kit in Hindi and English.

## Features
- Hindi / English toggle, Hinglish accepted
- Text, voice note, and notice photo/PDF intake
- Matter classification (cheque dishonour Section 138 = Criminal)
- At most 4 eligibility questions
- Confirmation screen — facts are never invented, missing = [Not provided]
- DLSA application preview, document checklist, What Happens Next
- NALSA helpline 15100, one tap away
- Indicative only, not legal advice. Final determination rests with the competent Legal Services Authority.

## Architecture
Mobile-first web app built in Google AI Studio with Gemini API for multimodal understanding (text, voice, image), structured classification and bilingual generation. Human confirmation screen before the final application is generated. Deployed on Google Cloud Run via AI Studio Publish.

## Demo cases
1. Woman: "Mere pati ne mujhe ghar se nikal diya, mere paas paise nahi hain, mujhe vakil chahiye."
2. Unpaid wages worker (Hindi)
3. Cheque bounce notice (Hinglish)

Built by Vishwajeet Sah — law student, Google Student Ambassador, Para Legal Volunteer, DLSA Sagar.
Gemini 4 Sprints, Delhi NCR, 18 December 2026 — Open Innovation / AI for India.
