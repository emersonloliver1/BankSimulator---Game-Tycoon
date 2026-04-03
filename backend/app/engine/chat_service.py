"""Chat negotiation service for client interactions in BankSim."""

from __future__ import annotations

import random

from app.models.client import Client
from app.models.loan import Product

# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------

PERSONALITY_MODIFIERS: dict[str, float] = {
    "receptivo": 0.20,
    "cauteloso": 0.00,
    "impaciente": -0.10,
    "desconfiado": -0.20,
    "fiel": 0.30,
}

MIN_TURNS: dict[str, int] = {
    "credit_card": 2,
    "personal_loan": 3,
    "payroll_loan": 3,
    "insurance": 2,
    "cdb": 2,
    "premium_savings": 2,
    "open_account": 1,
    "deposit": 1,
    "withdrawal": 1,
    "complaint": 2,
}

MAX_TURNS: dict[str, int] = {
    "credit_card": 4,
    "personal_loan": 5,
    "payroll_loan": 5,
    "insurance": 4,
    "cdb": 3,
    "premium_savings": 3,
    "open_account": 2,
    "deposit": 2,
    "withdrawal": 2,
    "complaint": 4,
}

NEGOTIABLE_TYPES: set[str] = {
    "credit_card",
    "personal_loan",
    "payroll_loan",
    "insurance",
    "cdb",
    "premium_savings",
}

CREDIT_PRODUCT_TYPES: set[str] = {
    "credit_card",
    "personal_loan",
    "payroll_loan",
}

# ---------------------------------------------------------------------------
# Core logic
# ---------------------------------------------------------------------------


def calculate_acceptance_chance(
    client: Client,
    product: Product | None,
    good_turns: int,
    bad_turns: int,
    demand_match: bool,
) -> float:
    """Return a float between 0.05 and 0.95 representing acceptance probability."""
    chance = 0.50

    # Satisfaction contribution (0-100 mapped to 0-0.20)
    satisfaction = client.satisfaction or 50
    chance += (satisfaction / 100.0) * 0.20

    # Demand match bonus
    if demand_match:
        chance += 0.25

    # Internal score bonus
    if (client.internal_score or 50) > 70:
        chance += 0.10

    # Personality modifier
    personality = client.personality or "cauteloso"
    chance += PERSONALITY_MODIFIERS.get(personality, 0.0)

    # Good / bad turns
    chance += good_turns * 0.10
    chance -= bad_turns * 0.10

    # Risk + credit product penalty
    if product is not None:
        if client.risk_profile == "high" and product.product_type in CREDIT_PRODUCT_TYPES:
            chance -= 0.25

        # Low income penalty
        if product.min_income > 0:
            effective_income = client.actual_income or client.income
            if effective_income < product.min_income * 1.5:
                chance -= 0.10

    return max(0.05, min(0.95, chance))


def resolve_offer(chance: float) -> bool:
    """Return True if the client accepts the offer based on *chance*."""
    return random.random() < chance


# ---------------------------------------------------------------------------
# Dialogue options
# ---------------------------------------------------------------------------

_OPENING_OPTIONS_CREDIT = [
    {"id": "op_credit_1", "text": "Bom dia! Vi que o senhor tem interesse em credito. Posso apresentar nossas opcoes?", "quality": "good"},
    {"id": "op_credit_2", "text": "Ola! Temos opcoes de credito disponiveis. Quer saber mais?", "quality": "neutral"},
    {"id": "op_credit_3", "text": "Entao, voce precisa de dinheiro, certo? Vamos logo resolver isso.", "quality": "bad"},
]

_OPENING_OPTIONS_INSURANCE = [
    {"id": "op_ins_1", "text": "Bom dia! Gostaria de conversar sobre protecao financeira para voce e sua familia?", "quality": "good"},
    {"id": "op_ins_2", "text": "Ola! Temos planos de seguro que podem te interessar.", "quality": "neutral"},
    {"id": "op_ins_3", "text": "Voce deveria comprar um seguro. Todo mundo precisa.", "quality": "bad"},
]

_OPENING_OPTIONS_GENERIC = [
    {"id": "op_gen_1", "text": "Bom dia! Como posso ajuda-lo hoje? Estou aqui para encontrar a melhor solucao.", "quality": "good"},
    {"id": "op_gen_2", "text": "Ola! Em que posso ajudar?", "quality": "neutral"},
    {"id": "op_gen_3", "text": "Diga logo o que voce precisa.", "quality": "bad"},
]

_MID_OPTIONS_CREDIT = [
    {"id": "mid_credit_1", "text": "Analisando seu perfil, essa taxa e bastante competitiva. Posso detalhar as condicoes?", "quality": "good"},
    {"id": "mid_credit_2", "text": "A taxa e essa. Quer seguir em frente?", "quality": "neutral"},
    {"id": "mid_credit_3", "text": "Olha, e pegar ou largar. Nao consigo melhorar.", "quality": "bad"},
]

_MID_OPTIONS_INSURANCE = [
    {"id": "mid_ins_1", "text": "Esse plano cobre emergencias e hospitalizacao. Posso mostrar a cobertura completa?", "quality": "good"},
    {"id": "mid_ins_2", "text": "O plano tem boa cobertura. Quer ver os detalhes?", "quality": "neutral"},
    {"id": "mid_ins_3", "text": "Sem seguro voce fica desprotegido. E melhor fechar logo.", "quality": "bad"},
]

_MID_OPTIONS_GENERIC = [
    {"id": "mid_gen_1", "text": "Entendo sua necessidade. Vou buscar a melhor opcao para o seu perfil.", "quality": "good"},
    {"id": "mid_gen_2", "text": "Certo, vou verificar o que temos disponivel.", "quality": "neutral"},
    {"id": "mid_gen_3", "text": "Hm, vou ver o que da pra fazer.", "quality": "bad"},
]

_CLOSING_OPTIONS_CREDIT = [
    {"id": "cl_credit_1", "text": "Com essas condicoes, acredito que e uma otima oportunidade. Podemos finalizar?", "quality": "good"},
    {"id": "cl_credit_2", "text": "Entao, vamos fechar o contrato?", "quality": "neutral"},
    {"id": "cl_credit_3", "text": "Se nao fechar agora, vai perder essa condicao.", "quality": "bad"},
]

_CLOSING_OPTIONS_INSURANCE = [
    {"id": "cl_ins_1", "text": "Garantir sua tranquilidade por esse valor e um excelente investimento. Fechamos?", "quality": "good"},
    {"id": "cl_ins_2", "text": "E isso ai. Quer fechar o seguro?", "quality": "neutral"},
    {"id": "cl_ins_3", "text": "Vai ficar sem seguro mesmo? Depois nao reclama.", "quality": "bad"},
]

_CLOSING_OPTIONS_GENERIC = [
    {"id": "cl_gen_1", "text": "Foi um prazer ajuda-lo! Posso confirmar tudo para o senhor?", "quality": "good"},
    {"id": "cl_gen_2", "text": "Certo, podemos finalizar?", "quality": "neutral"},
    {"id": "cl_gen_3", "text": "Pronto, e isso. Algo mais?", "quality": "bad"},
]


def _get_phase(turn: int, total_turns: int) -> str:
    if turn <= 1:
        return "opening"
    if turn >= total_turns:
        return "closing"
    return "mid"


def _is_credit_type(product_type: str | None) -> bool:
    return product_type in CREDIT_PRODUCT_TYPES


def _is_insurance_type(product_type: str | None) -> bool:
    return product_type == "insurance"


def get_dialogue_options(
    client: Client,
    product: Product | None,
    turn: int,
    total_turns: int,
) -> list[dict]:
    """Return a list of dialogue option dicts for the given turn."""
    product_type = product.product_type if product else None
    phase = _get_phase(turn, total_turns)

    if phase == "opening":
        if _is_credit_type(product_type):
            options = [dict(o) for o in _OPENING_OPTIONS_CREDIT]
        elif _is_insurance_type(product_type):
            options = [dict(o) for o in _OPENING_OPTIONS_INSURANCE]
        else:
            options = [dict(o) for o in _OPENING_OPTIONS_GENERIC]
    elif phase == "closing":
        if _is_credit_type(product_type):
            options = [dict(o) for o in _CLOSING_OPTIONS_CREDIT]
        elif _is_insurance_type(product_type):
            options = [dict(o) for o in _CLOSING_OPTIONS_INSURANCE]
        else:
            options = [dict(o) for o in _CLOSING_OPTIONS_GENERIC]
    else:
        if _is_credit_type(product_type):
            options = [dict(o) for o in _MID_OPTIONS_CREDIT]
        elif _is_insurance_type(product_type):
            options = [dict(o) for o in _MID_OPTIONS_INSURANCE]
        else:
            options = [dict(o) for o in _MID_OPTIONS_GENERIC]

    random.shuffle(options)
    return options


# ---------------------------------------------------------------------------
# Client responses
# ---------------------------------------------------------------------------

_RESPONSES: dict[str, dict[str, list[str]]] = {
    "receptivo": {
        "good": [
            "Que otimo! Gostei da explicacao, parece muito bom!",
            "Perfeito, e exatamente isso que eu precisava ouvir.",
            "Muito obrigado pela atencao! Estou bem interessado.",
            "Excelente! Voce explicou muito bem, estou confiante.",
        ],
        "neutral": [
            "Certo, entendi. Pode continuar.",
            "Ok, faz sentido. Vamos em frente.",
            "Tudo bem, parece razoavel.",
        ],
        "bad": [
            "Hmm, nao gostei muito dessa abordagem, mas vamos la...",
            "Acho que poderia ser um pouco mais atencioso, nao?",
            "Bom, nao era bem isso que eu esperava ouvir.",
        ],
    },
    "cauteloso": {
        "good": [
            "Interessante. Mas preciso analisar com calma antes de decidir.",
            "Parece bom, mas quero ver todos os detalhes antes.",
            "Gostei, porem quero entender cada clausula.",
            "Faz sentido. Pode me mostrar o contrato completo?",
        ],
        "neutral": [
            "Entendi. Vou pensar com calma.",
            "Ok, mas tenho algumas duvidas ainda.",
            "Certo. Preciso de mais informacoes para decidir.",
        ],
        "bad": [
            "Nao me convenceu. Preciso de argumentos mais solidos.",
            "Isso me parece precipitado. Vou pensar melhor.",
            "Hmm, estou com pe atras. Nao gostei da abordagem.",
        ],
    },
    "impaciente": {
        "good": [
            "Bom, direto ao ponto! E assim que eu gosto.",
            "Otimo, sem enrolacao. Vamos fechar isso?",
            "Perfeito, rapido e eficiente. Gostei!",
            "Finalmente alguem que nao enrola. Continue.",
        ],
        "neutral": [
            "Ta, entendi. Mas vamos agilizar isso?",
            "Ok, ok. Vamos logo.",
            "Certo. Proximo passo, por favor.",
        ],
        "bad": [
            "Isso ta demorando demais! Vamos acelerar?",
            "Pelo amor de Deus, quanto tempo mais isso vai levar?",
            "Estou perdendo minha paciencia aqui. Seja mais objetivo.",
        ],
    },
    "desconfiado": {
        "good": [
            "Hmm, ate que faz sentido. Mas tem alguma pegadinha?",
            "Interessante... mas quero ver a letra miuda.",
            "Ok, mas me garante que nao tem taxa escondida?",
            "Parece bom demais. Qual e o porco atras disso?",
        ],
        "neutral": [
            "Sei... vou verificar isso com cuidado.",
            "Hum, nao sei nao. Preciso pensar.",
            "Ta... mas voce tem certeza que e isso mesmo?",
        ],
        "bad": [
            "Nao confio nisso. Ja fui enganado por banco antes.",
            "Parece cilada. Nao vou cair nessa.",
            "Voce ta querendo me empurrar produto? Nao gostei.",
        ],
    },
    "fiel": {
        "good": [
            "Maravilha! Sempre fui bem atendido aqui, confio no banco.",
            "Otimo! Ja sou cliente ha anos e nunca me decepcionaram.",
            "Perfeito! Sabia que podia contar com voces.",
            "Excelente! Por isso que continuo com esse banco.",
        ],
        "neutral": [
            "Tudo bem, confio em voces. Vamos em frente.",
            "Ok, se o banco recomenda, deve ser bom.",
            "Certo, ja tenho historico bom com voces.",
        ],
        "bad": [
            "Puxa, nao esperava isso de voces. Estou um pouco chateado.",
            "Hm, nao e o padrao de atendimento que eu conheco aqui.",
            "Esperava mais, sendo cliente fiel ha tanto tempo...",
        ],
    },
}

_MOOD_MAP: dict[str, dict[str, str]] = {
    "receptivo": {"good": "feliz", "neutral": "neutro", "bad": "levemente_insatisfeito"},
    "cauteloso": {"good": "pensativo", "neutral": "neutro", "bad": "preocupado"},
    "impaciente": {"good": "satisfeito", "neutral": "impaciente", "bad": "irritado"},
    "desconfiado": {"good": "cauteloso_positivo", "neutral": "desconfiado", "bad": "hostil"},
    "fiel": {"good": "feliz", "neutral": "neutro", "bad": "decepcionado"},
}


def get_client_response(
    client: Client,
    product: Product | None,
    choice_quality: str,
    turn: int,
    total_turns: int,
) -> dict:
    """Return ``{"text": ..., "mood": ...}`` based on personality and choice quality."""
    personality = client.personality or "cauteloso"
    quality = choice_quality if choice_quality in ("good", "neutral", "bad") else "neutral"

    pool = _RESPONSES.get(personality, _RESPONSES["cauteloso"])
    texts = pool.get(quality, pool["neutral"])
    text = random.choice(texts)

    mood = _MOOD_MAP.get(personality, _MOOD_MAP["cauteloso"]).get(quality, "neutro")

    return {"text": text, "mood": mood}
