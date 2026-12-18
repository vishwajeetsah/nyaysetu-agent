# NyaySetu — Claim Free Legal Aid
### Legal aid exists. NyaySetu makes it claimable.
**Live:** https://nyaysetu-4648.ai.studio/

## The problem in numbers
| Pending cases in India | Where |
|---|---|
| **~5.6 crore** | All courts, 2026 |
| **~4.95 crore** | District & subordinate courts |
| **64 lakh** | High Courts |
| **~93,000** | Supreme Court |

```mermaid
pie title Pending cases by court level
"District courts" : 495
"High Courts" : 64
"Supreme Court" : 1
```
*Source: Ministry of Law & Justice parliamentary reply, March 2026 / NJDG. Pendency changes daily.*

**~80% Indians qualify for free legal aid, only ~15.5 lakh used it in 2023-24** (NALSA / India Justice Report). One reason cases stay pending: poor citizen never gets an advocate to fight, reply, or settle. Right exists under Article 39A and Section 12, Legal Services Authorities Act 1987 — claiming is the barrier.

## Solution
Citizen speaks/types Hindi, Hinglish, English, or uploads notice photo → Gemini extracts facts → max 4 eligibility questions → Section 12 likely-eligible → DLSA application PDF + checklist + What Happens Next, Hindi/English, NALSA 15100.

## Safeguards
Never invents facts, [Not provided] blanks, confirmation screen, indicative only, final decision DLSA. Cheque Section 138 = Criminal, no fake deadline.

## Architecture
Google AI Studio + Gemini multimodal, Cloud Run publish, React/Vite, server PDF endpoint.

## Builder
Vishwajeet Sah, B.A. LL.B. (Hons), Dr. Harisingh Gour Vishwavidyalaya, Sagar. Google Student Ambassador, Para Legal Volunteer DLSA Sagar. Gemini 4 Sprints, Open Innovation / AI for India. Government-initiative public-good, not commercial.

## How jury can test in 2 minutes
1. Open live app, Hindi toggle.
2. Type: "Main mahila hoon, pati ne ghar se nikala, paisa nahi hai" → Section 12(c) likely eligible → DLSA packet PDF.
3. Upload sample cheque notice photo → Criminal Section 138, no invented deadline.
4. Voice mic Hindi → transcription, typing fallback.
5. Download PDF → clean A4 application + checklist.
