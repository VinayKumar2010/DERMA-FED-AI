/**
 * Centralized Patient-Friendly Explanations & Safe Next-Step Guidance
 * Mirroring utils/patient_explanations.py
 */

export const PATIENT_EXPLANATIONS = {
  AKIEC:
    'Actinic keratoses are rough or scaly skin changes that commonly develop on skin with high sun exposure. Some can progress toward carcinoma; dermatological review is advised if changing, growing, or crusting.',
  BCC:
    'Basal cell carcinoma is a common cutaneous malignancy that typically grows slowly and is associated with cumulative ultraviolet exposure. Formal dermatological evaluation is recommended.',
  BKL:
    'Benign keratosis-like lesions are non-cancerous skin growths or seborrheic changes. Because appearance may mimic other neoplasms, changing lesions warrant professional assessment.',
  DF:
    'Dermatofibroma is a benign, firm fibrohistiocytic skin nodule that generally remains indolent. Any rapid alteration in size or pigment warrants clinical review.',
  MEL:
    'Melanoma is an aggressive malignancy arising from melanocytic cells. Immediate priority evaluation with a dermatologist or cutaneous oncologist is strongly recommended.',
  NV:
    'Melanocytic nevi represent common benign proliferations of melanocytes (moles). Routine clinical surveillance and ABCDE monitoring are advised.',
  VASC:
    'Vascular lesions represent benign vascular proliferations or hemangiomas. Professional assessment is recommended if expanding, bleeding, or symptomatic.',
};

export const NEXT_STEPS_GUIDANCE = {
  AKIEC: [
    'Monitor for noticeable changes in texture, thickness, or scaling.',
    'Schedule a formal dermatological evaluation for potential field therapy or cryosurgery.',
    'Seek prompt clinical assessment if bleeding, ulcerating, or painful.',
    'Do not rely solely on computational predictions to determine lesion status.',
  ],
  BCC: [
    'Schedule a timely in-person evaluation with a qualified dermatologist.',
    'Observe for nodular pearly borders, arborizing vessels, or non-healing ulceration.',
    'Seek prompt biopsy assessment if bleeding or failing to resolve.',
    'Do not rely solely on computational predictions to determine lesion status.',
  ],
  BKL: [
    'Document baseline clinical appearance and monitor for evolving pigment patterns.',
    'Consider formal dermatoscopic evaluation if lesion exhibits irregular borders.',
    'Seek medical assessment if bleeding, inflamed, or causing discomfort.',
    'Do not rely solely on computational predictions to determine lesion status.',
  ],
  DF: [
    'Observe for stability in size, central dimpling ("pinch sign"), and coloration.',
    'Consult a clinician if the nodule enlarges or becomes tender.',
    'Seek formal evaluation if spontaneous bleeding occurs.',
    'Do not rely solely on computational predictions to determine lesion status.',
  ],
  MEL: [
    'Promptly schedule an urgent evaluation with a specialist cutaneous oncology unit.',
    'Conduct full-body skin examination and evaluate for ABCDE atypical criteria.',
    'Seek immediate attention if rapidly evolving, asymmetric, or ulcerated.',
    'Do not rely solely on computational predictions to determine lesion status.',
  ],
  NV: [
    'Perform periodic photographic self-examination to detect emerging or changing moles.',
    'Consider baseline digital body mapping if multiple atypical nevi are present.',
    'Seek clinical review if asymmetry, multiple colors, or border notched changes arise.',
    'Do not rely solely on computational predictions to determine lesion status.',
  ],
  VASC: [
    'Monitor for changes in size, violaceous tone, or cutaneous thrombosis.',
    'Consult a healthcare provider if lesion bleeds profusely upon minimal trauma.',
    'Seek clinical evaluation for definitive differential diagnosis.',
    'Do not rely solely on computational predictions to determine lesion status.',
  ],
};

