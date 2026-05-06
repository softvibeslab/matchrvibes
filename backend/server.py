from fastapi import FastAPI, APIRouter, HTTPException, Query
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import json
import logging
import random
import re
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
import uuid
from datetime import datetime, timezone, timedelta


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

app = FastAPI(title="LeadMatch API")
api_router = APIRouter(prefix="/api")


# ------------------------- Models -------------------------
class AIAnalysis(BaseModel):
    executive_summary: str
    strengths: List[str]
    objections: List[str]
    recommendations: List[str]
    intent_level: int  # 0-100


class Lead(BaseModel):
    id: str
    name: str
    age: int
    headshot: str
    property_photos: List[str]
    budget_min: int
    budget_max: int
    location: str
    desired_zones: List[str]
    property_type: str
    timeline: str
    score: int
    urgency: Literal["Alta", "Media", "Baja"]
    source: str
    bio: str
    ai_analysis: AIAnalysis
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class SwipeAction(BaseModel):
    lead_id: str
    action: Literal["like", "dislike", "superlike"]


class SwipeResponse(BaseModel):
    matched: bool
    match_id: Optional[str] = None
    lead_id: str


class Match(BaseModel):
    id: str
    lead_id: str
    action: str
    matched_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class Message(BaseModel):
    id: str
    match_id: str
    sender: Literal["broker", "lead"]
    text: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))


class MessageCreate(BaseModel):
    text: str
    sender: Literal["broker", "lead"] = "broker"


# ------------------------- Seed Data -------------------------
HEADSHOTS = [
    "https://images.unsplash.com/photo-1581322929625-f4aab333778a?w=800&q=80",
    "https://images.unsplash.com/photo-1609371497456-3a55a205d5eb?w=800&q=80",
    "https://images.unsplash.com/photo-1740198321428-53cce7021f17?w=800&q=80",
    "https://images.unsplash.com/photo-1523529831-3b6372bedacd?w=800&q=80",
    "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=800&q=80",
    "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=800&q=80",
    "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=800&q=80",
    "https://images.unsplash.com/photo-1560250097-0b93528c311a?w=800&q=80",
    "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=800&q=80",
    "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&q=80",
    "https://images.unsplash.com/photo-1580489944761-15a19d654956?w=800&q=80",
    "https://images.unsplash.com/photo-1463453091185-61582044d556?w=800&q=80",
    "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=800&q=80",
    "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=800&q=80",
]

PROPERTY_SETS = [
    [
        "https://images.unsplash.com/photo-1613977257363-707ba9348227?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1600566753190-17f0baa2a6c3?w=900&h=1300&fit=crop&crop=entropy&q=80",
    ],
    [
        "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1600566753376-12c8ab7fb75b?w=900&h=1300&fit=crop&crop=entropy&q=80",
    ],
    [
        "https://images.unsplash.com/photo-1600566753086-00f18fe6ba61?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1600607687644-c7171b42498f?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1600585154526-990dced4db0d?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1600566753151-384129cf4e3e?w=900&h=1300&fit=crop&crop=entropy&q=80",
    ],
    [
        "https://images.unsplash.com/photo-1582268611958-ebfd161ef9cf?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1600573472592-401b489a3cdc?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1600573472556-e636c2acda88?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?w=900&h=1300&fit=crop&crop=entropy&q=80",
    ],
    [
        "https://images.unsplash.com/photo-1567496898669-ee935f5f647a?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1560185007-cde436f6a4d0?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1505691938895-1758d7feb511?w=900&h=1300&fit=crop&crop=entropy&q=80",
    ],
    [
        "https://images.unsplash.com/photo-1580587771525-78b9dba3b914?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1564013799919-ab600027ffc6?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1570129477492-45c003edd2be?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1523217582562-09d0def993a6?w=900&h=1300&fit=crop&crop=entropy&q=80",
    ],
    [
        "https://images.unsplash.com/photo-1512917774080-9991f1c4c750?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?w=900&h=1300&fit=crop&crop=entropy&q=80",
        "https://images.unsplash.com/photo-1613977257363-707ba9348227?w=900&h=1300&fit=crop&crop=entropy&q=80",
    ],
]


def _pick_properties(i: int) -> List[str]:
    return PROPERTY_SETS[i % len(PROPERTY_SETS)]


SEED_LEADS = [
    {
        "name": "Sofía Ramírez García", "age": 34,
        "budget_min": 3_500_000, "budget_max": 5_000_000,
        "location": "Ciudad de México", "desired_zones": ["Polanco", "Lomas de Chapultepec", "Bosques"],
        "property_type": "Casa", "timeline": "0-3 meses", "score": 94, "urgency": "Alta",
        "source": "Referral",
        "bio": "Ejecutiva de marketing relocalizándose desde Monterrey con su familia. Busca cerrar antes del próximo trimestre.",
        "ai_analysis": {
            "executive_summary": "Lead VIP de altísima calidad con decisión de compra confirmada en <90 días. Presupuesto validado mediante pre-aprobación bancaria BBVA. Fuerte alineación con oferta de lujo residencial.",
            "strengths": [
                "Pre-aprobación hipotecaria vigente por $4.2M MXN",
                "Relocalización con fecha tope definida (Q2)",
                "Tomadora de decisión única y con capital líquido",
                "Referida por cliente satisfecho (alto nivel de confianza)",
            ],
            "objections": [
                "Exige 4 recámaras con estudio + áreas verdes privadas",
                "Sensible a ruido y seguridad perimetral",
            ],
            "recommendations": [
                "Presentar primero Polanco IV con casa de 380 m²",
                "Destacar amenities familiares y escuelas bilingües cercanas",
                "Agendar tour presencial esta semana; competencia activa",
            ],
            "intent_level": 92,
        },
    },
    {
        "name": "Carlos Mendoza López", "age": 41,
        "budget_min": 2_000_000, "budget_max": 3_000_000,
        "location": "Ciudad de México", "desired_zones": ["Condesa", "Roma Norte", "Juárez"],
        "property_type": "Departamento", "timeline": "3-6 meses", "score": 88, "urgency": "Alta",
        "source": "Facebook Ads",
        "bio": "Arquitecto senior en búsqueda de loft contemporáneo con terraza. Valora diseño sobre metros.",
        "ai_analysis": {
            "executive_summary": "Profesional creativo con poder adquisitivo sólido. Altamente sensible a la estética arquitectónica. Conversión probable con propiedades de diseño curado.",
            "strengths": [
                "Capacidad financiera verificada vía score crediticio 820",
                "Decisión emocional basada en diseño, no solo precio",
                "Interactúa semanalmente con anuncios premium",
            ],
            "objections": [
                "Rechaza edificios genéricos post-2010 sin personalidad",
                "Requiere terraza o balcón mayor a 10 m²",
            ],
            "recommendations": [
                "Enviar portafolio curado de lofts de autor en Condesa",
                "Incluir renders y planos arquitectónicos, no solo fotos",
                "Mencionar storytelling del desarrollador",
            ],
            "intent_level": 85,
        },
    },
    {
        "name": "Valentina Torres Ruiz", "age": 28,
        "budget_min": 1_200_000, "budget_max": 1_800_000,
        "location": "Ciudad de México", "desired_zones": ["Roma Norte", "Del Valle", "Narvarte"],
        "property_type": "Departamento", "timeline": "6-12 meses", "score": 76, "urgency": "Media",
        "source": "Website",
        "bio": "Emprendedora tech, primer comprador. Busca departamento de 1-2 recámaras para vivir sola.",
        "ai_analysis": {
            "executive_summary": "Compradora primeriza con presupuesto ajustado pero estable. Requerirá acompañamiento financiero pero conversión probable en 6-9 meses.",
            "strengths": [
                "Ingresos recurrentes de startup en serie A",
                "Ahorros líquidos para enganche del 20%",
                "Alta interacción con tours virtuales",
            ],
            "objections": [
                "Preocupación por comisión de administración mensual",
                "Duda entre rentar vs comprar",
            ],
            "recommendations": [
                "Ofrecer asesoría financiera con simulador Infonavit/FOVISSSTE",
                "Comparativa inversión vs renta a 10 años",
                "Destacar propiedades con mantenimiento bajo $4,000/mes",
            ],
            "intent_level": 68,
        },
    },
    {
        "name": "Diego Fernández Silva", "age": 45,
        "budget_min": 8_000_000, "budget_max": 12_000_000,
        "location": "Ciudad de México", "desired_zones": ["Lomas de Chapultepec", "Bosques", "Interlomas"],
        "property_type": "Casa", "timeline": "0-3 meses", "score": 91, "urgency": "Alta",
        "source": "Referral",
        "bio": "CEO de empresa farmacéutica. Busca casa familiar con espacio para oficina en casa y seguridad 24/7.",
        "ai_analysis": {
            "executive_summary": "Ejecutivo C-suite con capital propio (cash buyer). Transacción de alto ticket y velocidad cierre superior a media. Prioridad máxima para asignar broker senior.",
            "strengths": [
                "Compra 100% de contado (sin hipoteca)",
                "Referido por notario público asociado",
                "Decisión rápida, historial de cierres < 30 días",
            ],
            "objections": [
                "Exige privacidad total y caseta con vigilancia armada",
                "No aceptará casas en fraccionamientos abiertos",
            ],
            "recommendations": [
                "Gestionar visitas privadas fuera de horario público",
                "Presentar solo propiedades con sistema de seguridad instalado",
                "Involucrar a concierge y notario en el pitch",
            ],
            "intent_level": 95,
        },
    },
    {
        "name": "Mariana Castillo Hernández", "age": 32,
        "budget_min": 2_500_000, "budget_max": 3_500_000,
        "location": "Ciudad de México", "desired_zones": ["Santa Fe", "Interlomas"],
        "property_type": "Departamento", "timeline": "12+ meses", "score": 68, "urgency": "Baja",
        "source": "Instagram",
        "bio": "Abogada corporativa. Explorando opciones a largo plazo, quiere comparar zonas.",
        "ai_analysis": {
            "executive_summary": "Lead en fase exploratoria temprana. Conversión a mediano plazo. Nutrir con contenido de valor en lugar de presión de cierre.",
            "strengths": [
                "Capacidad económica confirmada",
                "Engagement alto con newsletter semanal",
            ],
            "objections": [
                "No ha decidido zona",
                "Sin urgencia de mudanza",
                "Actualmente rentando con contrato vigente hasta 2026",
            ],
            "recommendations": [
                "Incluir en drip campaign de mercado Santa Fe",
                "Invitar a eventos exclusivos de preventa",
                "Seguimiento trimestral, no semanal",
            ],
            "intent_level": 42,
        },
    },
    {
        "name": "Andrés Vargas Ortiz", "age": 38,
        "budget_min": 1_500_000, "budget_max": 2_500_000,
        "location": "Ciudad de México", "desired_zones": ["Narvarte", "Del Valle", "Nápoles"],
        "property_type": "Casa", "timeline": "3-6 meses", "score": 85, "urgency": "Media",
        "source": "Google Ads",
        "bio": "Ingeniero civil con familia de 4. Busca casa con jardín y 3 recámaras.",
        "ai_analysis": {
            "executive_summary": "Comprador familiar con necesidad concreta. Perfil estable con alta probabilidad de cierre en próximo trimestre.",
            "strengths": [
                "Empleo fijo en constructora multinacional por 12 años",
                "Familia definida, necesidad real de espacio",
                "Pre-calificado por HSBC",
            ],
            "objections": [
                "Sensible a precio, comparará mínimo 5 opciones",
                "Requiere 2 cajones de estacionamiento",
            ],
            "recommendations": [
                "Presentar comparativo de 3 casas similares en zona",
                "Incluir análisis de plusvalía a 5 años",
                "Enfatizar cercanía a escuelas y parques",
            ],
            "intent_level": 78,
        },
    },
    {
        "name": "Isabella Morales Quiroga", "age": 29,
        "budget_min": 1_800_000, "budget_max": 2_500_000,
        "location": "Ciudad de México", "desired_zones": ["Del Valle", "Narvarte", "Portales"],
        "property_type": "Departamento", "timeline": "6-12 meses", "score": 72, "urgency": "Media",
        "source": "Website",
        "bio": "Médica residente. Busca departamento cercano al hospital ABC, con seguridad y buena conectividad.",
        "ai_analysis": {
            "executive_summary": "Profesional de la salud con estabilidad laboral. Conversión media con enfoque en ubicación estratégica cercana al trabajo.",
            "strengths": [
                "Ingresos estables como médico residente",
                "Búsqueda definida por cercanía al trabajo",
                "Interesada en inversión a largo plazo",
            ],
            "objections": [
                "Horarios limitados para tours",
                "Prioriza tiempos de traslado cortos",
            ],
            "recommendations": [
                "Ofrecer tours virtuales 360° por horario flexible",
                "Destacar propiedades a <20 min del ABC",
                "Incluir análisis de tráfico en horas pico",
            ],
            "intent_level": 70,
        },
    },
    {
        "name": "Rodrigo Jiménez Paz", "age": 52,
        "budget_min": 15_000_000, "budget_max": 20_000_000,
        "location": "Ciudad de México", "desired_zones": ["San Ángel", "Jardines del Pedregal", "Tlalpan"],
        "property_type": "Casa", "timeline": "0-3 meses", "score": 96, "urgency": "Alta",
        "source": "Referral",
        "bio": "Empresario dueño de cadena restaurantera. Busca residencia colonial renovada o casa de autor.",
        "ai_analysis": {
            "executive_summary": "Lead élite de altísimo ticket. Patrimonio líquido > $50M. Requiere atención personalizada VIP y discreción absoluta en todo el proceso.",
            "strengths": [
                "Compra patrimonial, no financiera",
                "Red de referidos de alto valor",
                "Capacidad de cerrar en 2 semanas máximo",
                "Influencia en círculo empresarial mexicano",
            ],
            "objections": [
                "Rechaza publicidad masiva o visibilidad pública",
                "Demanda exclusividad absoluta del broker",
                "Sensible a antecedentes históricos de la propiedad",
            ],
            "recommendations": [
                "Asignar único broker senior (no rotación)",
                "Ofrecer propiedades off-market exclusivas",
                "Gestionar NDA antes de compartir ubicaciones",
                "Incluir servicio concierge completo (notario, arquitecto, interiorista)",
            ],
            "intent_level": 98,
        },
    },
    {
        "name": "Camila Herrera Soto", "age": 26,
        "budget_min": 900_000, "budget_max": 1_300_000,
        "location": "Ciudad de México", "desired_zones": ["Coyoacán", "Tlalpan", "Centro"],
        "property_type": "Estudio", "timeline": "12+ meses", "score": 64, "urgency": "Baja",
        "source": "Facebook Ads",
        "bio": "Diseñadora freelance. Primera vez comprando. Aún evalúa si es mejor rentar o comprar.",
        "ai_analysis": {
            "executive_summary": "Lead en etapa de investigación temprana. Ingresos variables por ser freelance limitan pre-aprobación. Nutrición educativa recomendada.",
            "strengths": [
                "Interés genuino, interactúa con guías educativas",
                "Ubicación flexible (abierta a diferentes zonas)",
            ],
            "objections": [
                "Ingresos freelance dificultan aprobación hipotecaria",
                "Requiere enganche más alto (30%+)",
                "Sin urgencia real de mudanza",
            ],
            "recommendations": [
                "Enviar guía de compra primer hogar",
                "Conectar con asesor hipotecario para freelancers",
                "Mantener contacto trimestral de bajo toque",
            ],
            "intent_level": 35,
        },
    },
    {
        "name": "Mateo Álvarez Vega", "age": 47,
        "budget_min": 5_000_000, "budget_max": 7_000_000,
        "location": "Ciudad de México", "desired_zones": ["Interlomas", "Bosques", "Tecamachalco"],
        "property_type": "Casa", "timeline": "0-3 meses", "score": 89, "urgency": "Alta",
        "source": "LinkedIn",
        "bio": "Director financiero internacional. Retorno a México tras 10 años en Londres. Busca casa familiar de 5+ recámaras.",
        "ai_analysis": {
            "executive_summary": "Expatriado retornando con presupuesto en dólares y alta urgencia. Familia ya inscrita en colegio internacional. Cierre inminente.",
            "strengths": [
                "Capacidad de pago en USD, menor riesgo cambiario",
                "Mudanza confirmada para próximos 60 días",
                "Familia ya comprometida con zona escolar",
            ],
            "objections": [
                "Comparará con estándares de construcción europeos",
                "Demanda domótica integrada (smart home)",
            ],
            "recommendations": [
                "Presentar casas con tecnología Control4/Savant",
                "Destacar proximidad a Greengates, Edron, Westhill",
                "Incluir proceso migratorio y domiciliación bancaria",
            ],
            "intent_level": 90,
        },
    },
    {
        "name": "Lucía Ramírez Moreno", "age": 31,
        "budget_min": 1_800_000, "budget_max": 2_300_000,
        "location": "Ciudad de México", "desired_zones": ["Nápoles", "Del Valle", "Narvarte"],
        "property_type": "Departamento", "timeline": "3-6 meses", "score": 81, "urgency": "Media",
        "source": "Referral",
        "bio": "Gerente de producto en fintech. Busca departamento de 2 recámaras, pet-friendly y con roof garden.",
        "ai_analysis": {
            "executive_summary": "Millennial profesional con ingreso dual confirmado (pareja). Referida por cliente activo. Preferencia clara por amenities modernos.",
            "strengths": [
                "Doble ingreso comprobado",
                "Referral de alto valor (convertido en 3 meses)",
                "Aprobación en 4 bancos pendiente",
            ],
            "objections": [
                "Requiere pet-friendly sin restricciones de tamaño",
                "Amenities deben incluir coworking y gym premium",
            ],
            "recommendations": [
                "Filtrar solo edificios verticales 2022+",
                "Destacar roof gardens con vista",
                "Incluir reglamentos pet-friendly en presentación",
            ],
            "intent_level": 82,
        },
    },
    {
        "name": "Santiago Delgado Cruz", "age": 39,
        "budget_min": 3_000_000, "budget_max": 4_000_000,
        "location": "Ciudad de México", "desired_zones": ["Tecamachalco", "Interlomas", "Herradura"],
        "property_type": "Casa", "timeline": "6-12 meses", "score": 78, "urgency": "Media",
        "source": "Website",
        "bio": "Socio consultor McKinsey. Busca segunda propiedad familiar, actualmente en Condesa.",
        "ai_analysis": {
            "executive_summary": "Comprador sofisticado con experiencia previa en transacciones inmobiliarias. Enfoque analítico, requiere data y ROI para decidir.",
            "strengths": [
                "Historial de inversión inmobiliaria (3 propiedades previas)",
                "Capacidad financiera premium validada",
                "Decisión basada en análisis cuantitativo",
            ],
            "objections": [
                "Demanda análisis de plusvalía con datos comparables",
                "Solicitará due diligence técnica y legal profunda",
            ],
            "recommendations": [
                "Preparar dashboard de métricas con cap rate, yield",
                "Incluir comparables transaccionales últimos 24 meses",
                "Ofrecer acceso a informes de avaluó independiente",
            ],
            "intent_level": 74,
        },
    },
    {
        "name": "Regina Pérez Mora", "age": 35,
        "budget_min": 4_000_000, "budget_max": 6_000_000,
        "location": "Ciudad de México", "desired_zones": ["Polanco", "Juárez", "Reforma"],
        "property_type": "Penthouse", "timeline": "0-3 meses", "score": 93, "urgency": "Alta",
        "source": "Instagram",
        "bio": "Influencer lifestyle con 2M seguidores. Busca penthouse fotogénico con vista panorámica a CDMX.",
        "ai_analysis": {
            "executive_summary": "Lead con influencia mediática significativa. Potencial de marketing cruzado altísimo. Cerrar genera ROI amplificado vía su audiencia.",
            "strengths": [
                "Ingresos comprobados vía contratos con marcas globales",
                "Cierre genera contenido orgánico valioso para desarrollador",
                "Decisión rápida e impulsiva una vez conectada emocionalmente",
            ],
            "objections": [
                "Exige terraza con vista 'instagrammable'",
                "Requiere privacidad a pesar de exposición pública",
                "Rechaza propiedades ya expuestas en redes sociales",
            ],
            "recommendations": [
                "Ofrecer tour privado con arquitecto y fotógrafo",
                "Proponer acuerdo de co-creación de contenido post-cierre",
                "Presentar penthouses off-market primero",
            ],
            "intent_level": 88,
        },
    },
    {
        "name": "Emiliano Rojas Vega", "age": 44,
        "budget_min": 2_800_000, "budget_max": 3_800_000,
        "location": "Ciudad de México", "desired_zones": ["Tepepan", "Xochimilco", "Coyoacán"],
        "property_type": "Casa", "timeline": "3-6 meses", "score": 87, "urgency": "Media",
        "source": "Facebook Ads",
        "bio": "Artista plástico reconocido. Busca casa con jardín amplio y espacio para taller/galería privada.",
        "ai_analysis": {
            "executive_summary": "Comprador de nicho con necesidades específicas. Alta fidelidad emocional una vez encontrada la propiedad correcta. Conversión lenta pero sólida.",
            "strengths": [
                "Patrimonio líquido diversificado (cuadros, bienes raíces)",
                "Decisión propia, sin intermediarios",
                "Permanencia esperada > 15 años",
            ],
            "objections": [
                "Requiere mínimo 400 m² de terreno",
                "Espacio independiente para taller con entrada propia",
                "Prefiere arquitectura tradicional mexicana sobre moderna",
            ],
            "recommendations": [
                "Curar propiedades con character histórico",
                "Resaltar espacios exteriores y luz natural",
                "Conectar con arquitectos especialistas en restauración",
            ],
            "intent_level": 80,
        },
    },
]


async def _seed_if_empty():
    """Idempotent seeding of leads."""
    count = await db.leads.count_documents({})
    if count > 0:
        return count

    leads_docs = []
    for i, raw in enumerate(SEED_LEADS):
        lead = {
            "id": str(uuid.uuid4()),
            "name": raw["name"],
            "age": raw["age"],
            "headshot": HEADSHOTS[i % len(HEADSHOTS)],
            "property_photos": _pick_properties(i),
            "budget_min": raw["budget_min"],
            "budget_max": raw["budget_max"],
            "location": raw["location"],
            "desired_zones": raw["desired_zones"],
            "property_type": raw["property_type"],
            "timeline": raw["timeline"],
            "score": raw["score"],
            "urgency": raw["urgency"],
            "source": raw["source"],
            "bio": raw["bio"],
            "ai_analysis": raw["ai_analysis"],
            "created_at": datetime.now(timezone.utc) - timedelta(days=random.randint(0, 15)),
        }
        leads_docs.append(lead)
    await db.leads.insert_many(leads_docs)
    return len(leads_docs)


# ------------------------- Routes -------------------------
@api_router.get("/")
async def root():
    return {"message": "LeadMatch API", "status": "ok"}


@api_router.post("/seed")
async def seed():
    inserted = await _seed_if_empty()
    return {"seeded": inserted}


@api_router.post("/reset")
async def reset():
    """Reset swipes/matches/messages/boosts/notifications-seen but keep leads."""
    await db.swipes.delete_many({})
    await db.matches.delete_many({})
    await db.messages.delete_many({})
    await db.boosts.delete_many({})
    await db.notifications_seen.delete_many({})
    return {"ok": True}


@api_router.post("/hard_reset")
async def hard_reset():
    """Wipe everything & reseed."""
    await db.swipes.delete_many({})
    await db.matches.delete_many({})
    await db.messages.delete_many({})
    await db.leads.delete_many({})
    inserted = await _seed_if_empty()
    return {"seeded": inserted}


@api_router.get("/leads", response_model=List[Lead])
async def list_leads(
    exclude_swiped: bool = True,
    limit: int = 50,
    budget_min: Optional[int] = None,
    budget_max: Optional[int] = None,
    min_score: Optional[int] = None,
    urgencies: Optional[str] = Query(None, description="Comma-separated list"),
    property_types: Optional[str] = Query(None, description="Comma-separated list"),
    zones: Optional[str] = Query(None, description="Comma-separated list"),
    sources: Optional[str] = Query(None, description="Comma-separated list"),
):
    await _seed_if_empty()

    swiped_ids = []
    if exclude_swiped:
        cursor = db.swipes.find({}, {"_id": 0, "lead_id": 1})
        async for s in cursor:
            swiped_ids.append(s["lead_id"])

    query: dict = {}
    if swiped_ids:
        query["id"] = {"$nin": swiped_ids}
    if budget_min is not None:
        query["budget_max"] = {"$gte": budget_min}
    if budget_max is not None:
        query.setdefault("budget_min", {})
        if isinstance(query.get("budget_min"), dict):
            query["budget_min"]["$lte"] = budget_max
        else:
            query["budget_min"] = {"$lte": budget_max}
    if min_score is not None:
        query["score"] = {"$gte": min_score}
    if urgencies:
        urg_list = [u.strip() for u in urgencies.split(",") if u.strip()]
        if urg_list:
            query["urgency"] = {"$in": urg_list}
    if property_types:
        pt_list = [p.strip() for p in property_types.split(",") if p.strip()]
        if pt_list:
            query["property_type"] = {"$in": pt_list}
    if zones:
        z_list = [z.strip() for z in zones.split(",") if z.strip()]
        if z_list:
            query["desired_zones"] = {"$in": z_list}
    if sources:
        s_list = [s.strip() for s in sources.split(",") if s.strip()]
        if s_list:
            query["source"] = {"$in": s_list}

    docs = await db.leads.find(query, {"_id": 0}).limit(limit).to_list(limit)
    docs.sort(key=lambda d: d.get("score", 0), reverse=True)
    return [Lead(**d) for d in docs]


@api_router.get("/leads/{lead_id}", response_model=Lead)
async def get_lead(lead_id: str):
    doc = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    if not doc:
        raise HTTPException(status_code=404, detail="Lead not found")
    return Lead(**doc)


@api_router.post("/swipes", response_model=SwipeResponse)
async def create_swipe(swipe: SwipeAction):
    lead = await db.leads.find_one({"id": swipe.lead_id}, {"_id": 0})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    await db.swipes.insert_one({
        "id": str(uuid.uuid4()),
        "lead_id": swipe.lead_id,
        "action": swipe.action,
        "created_at": datetime.now(timezone.utc),
    })

    # Matching logic: Likes/SuperLikes match with probability based on score
    matched = False
    match_id = None
    if swipe.action in ("like", "superlike"):
        # higher score = higher match chance; superlike always matches
        score = lead.get("score", 50)
        threshold = 35 if swipe.action == "superlike" else max(20, 100 - score)
        roll = random.randint(0, 99)
        if swipe.action == "superlike" or roll >= threshold:
            matched = True
            match_id = str(uuid.uuid4())
            await db.matches.insert_one({
                "id": match_id,
                "lead_id": swipe.lead_id,
                "action": swipe.action,
                "matched_at": datetime.now(timezone.utc),
            })
            # Seed an opening message from the lead
            first_line = f"Hola, vi tu perfil y me interesa saber más sobre tus propiedades en {lead['desired_zones'][0]}."
            await db.messages.insert_one({
                "id": str(uuid.uuid4()),
                "match_id": match_id,
                "sender": "lead",
                "text": first_line,
                "timestamp": datetime.now(timezone.utc),
            })

    return SwipeResponse(matched=matched, match_id=match_id, lead_id=swipe.lead_id)


@api_router.get("/matches")
async def list_matches():
    """Return matches with embedded lead info."""
    matches = await db.matches.find({}, {"_id": 0}).sort("matched_at", -1).to_list(200)
    out = []
    for m in matches:
        lead = await db.leads.find_one({"id": m["lead_id"]}, {"_id": 0})
        if not lead:
            continue
        last_msg = await db.messages.find_one(
            {"match_id": m["id"]}, {"_id": 0}, sort=[("timestamp", -1)]
        )
        unread = await db.messages.count_documents({"match_id": m["id"], "sender": "lead"})
        out.append({
            "match_id": m["id"],
            "matched_at": m["matched_at"].isoformat() if isinstance(m["matched_at"], datetime) else m["matched_at"],
            "action": m.get("action", "like"),
            "lead": lead,
            "last_message": last_msg["text"] if last_msg else None,
            "last_message_at": (last_msg["timestamp"].isoformat() if last_msg and isinstance(last_msg["timestamp"], datetime) else None),
            "unread_count": unread,
        })
    return out


@api_router.get("/matches/{match_id}")
async def get_match(match_id: str):
    m = await db.matches.find_one({"id": match_id}, {"_id": 0})
    if not m:
        raise HTTPException(status_code=404, detail="Match not found")
    lead = await db.leads.find_one({"id": m["lead_id"]}, {"_id": 0})
    return {
        "match_id": m["id"],
        "lead": lead,
        "matched_at": m["matched_at"].isoformat() if isinstance(m["matched_at"], datetime) else m["matched_at"],
    }


@api_router.get("/chats/{match_id}")
async def get_chat(match_id: str):
    m = await db.matches.find_one({"id": match_id}, {"_id": 0})
    if not m:
        raise HTTPException(status_code=404, detail="Match not found")
    msgs = await db.messages.find({"match_id": match_id}, {"_id": 0}).sort("timestamp", 1).to_list(500)
    # serialize datetimes
    out_msgs = []
    for msg in msgs:
        ts = msg.get("timestamp")
        if isinstance(ts, datetime):
            msg["timestamp"] = ts.isoformat()
        out_msgs.append(msg)
    return {"match_id": match_id, "messages": out_msgs}


@api_router.post("/chats/{match_id}/messages")
async def send_message(match_id: str, msg: MessageCreate):
    m = await db.matches.find_one({"id": match_id}, {"_id": 0})
    if not m:
        raise HTTPException(status_code=404, detail="Match not found")

    doc = {
        "id": str(uuid.uuid4()),
        "match_id": match_id,
        "sender": msg.sender,
        "text": msg.text,
        "timestamp": datetime.now(timezone.utc),
    }
    await db.messages.insert_one(dict(doc))
    doc["timestamp"] = doc["timestamp"].isoformat()

    # If broker sent, auto-reply from lead with a short delay-simulated response
    if msg.sender == "broker":
        lead = await db.leads.find_one({"id": m["lead_id"]}, {"_id": 0})
        auto_replies = [
            f"Perfecto, sí tengo disponibilidad. ¿Me puedes enviar fotos?",
            f"Me interesa. ¿Cuál es el rango final con gastos incluidos?",
            f"Gracias por responder rápido. ¿Podemos agendar una visita?",
            f"Sí, {lead['desired_zones'][0]} es mi primera opción.",
            f"¿Hay flexibilidad en el precio para cierre rápido?",
        ]
        reply = {
            "id": str(uuid.uuid4()),
            "match_id": match_id,
            "sender": "lead",
            "text": random.choice(auto_replies),
            "timestamp": datetime.now(timezone.utc) + timedelta(seconds=2),
        }
        await db.messages.insert_one(dict(reply))

    return {"ok": True, "message": doc}


# ------------------------- AI (Gemini 3 Flash) helpers -------------------------
async def _ai_chat(system_message: str, user_message: str, session_id: str) -> Optional[str]:
    """Run a single-turn message via Gemini 3 Flash. Returns None on failure."""
    if not EMERGENT_LLM_KEY:
        return None
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage  # local import (lazy)
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=session_id,
            system_message=system_message,
        ).with_model("gemini", "gemini-3-flash-preview")
        resp = await chat.send_message(UserMessage(text=user_message))
        return resp
    except Exception as e:
        logging.getLogger(__name__).warning(f"AI call failed: {e}")
        return None


def _extract_json(text: str) -> Optional[dict]:
    """Extract first JSON object from a text response that may include code fences."""
    if not text:
        return None
    # try fenced ```json ... ```
    m = re.search(r"```(?:json)?\s*(\{[\s\S]*?\})\s*```", text)
    candidate = m.group(1) if m else None
    if candidate is None:
        # find first { ... } block (greedy until last })
        m2 = re.search(r"\{[\s\S]*\}", text)
        candidate = m2.group(0) if m2 else None
    if candidate is None:
        return None
    try:
        return json.loads(candidate)
    except Exception:
        return None


def _extract_json_array(text: str) -> Optional[list]:
    if not text:
        return None
    m = re.search(r"```(?:json)?\s*(\[[\s\S]*?\])\s*```", text)
    candidate = m.group(1) if m else None
    if candidate is None:
        m2 = re.search(r"\[[\s\S]*\]", text)
        candidate = m2.group(0) if m2 else None
    if candidate is None:
        return None
    try:
        return json.loads(candidate)
    except Exception:
        return None


@api_router.post("/leads/{lead_id}/refresh_ai_analysis")
async def refresh_ai_analysis(lead_id: str):
    lead = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")

    # Spanish prompt; output schema strictly enforced
    system = (
        "Eres un analista senior de leads inmobiliarios para brokers premium en LATAM. "
        "Devuelves UNICAMENTE un objeto JSON válido sin markdown, sin texto extra. "
        "El JSON debe tener EXACTAMENTE estas claves: "
        "executive_summary (string conciso, 2-3 frases), "
        "strengths (array de 3-5 strings, cada uno corto y accionable), "
        "objections (array de 2-4 strings, riesgos u objeciones probables), "
        "recommendations (array de 3-5 strings, pasos concretos para cerrar), "
        "intent_level (entero 0-100 que estime probabilidad de compra)."
    )
    user = (
        f"Analiza este lead y entrega el JSON solicitado en español:\n\n"
        f"Nombre: {lead.get('name')}\n"
        f"Edad: {lead.get('age')}\n"
        f"Presupuesto: ${lead.get('budget_min'):,} - ${lead.get('budget_max'):,} MXN\n"
        f"Tipo de propiedad: {lead.get('property_type')}\n"
        f"Zonas deseadas: {', '.join(lead.get('desired_zones', []))}\n"
        f"Timeline: {lead.get('timeline')}\n"
        f"Score CRM: {lead.get('score')}/100\n"
        f"Urgencia: {lead.get('urgency')}\n"
        f"Fuente del lead: {lead.get('source')}\n"
        f"Contexto / Bio: {lead.get('bio')}\n"
    )
    raw = await _ai_chat(system, user, session_id=f"lead-analysis-{lead_id}")
    parsed = _extract_json(raw) if raw else None
    if not parsed or not all(
        k in parsed for k in ("executive_summary", "strengths", "objections", "recommendations", "intent_level")
    ):
        return {"ok": False, "ai": False, "ai_analysis": lead.get("ai_analysis"), "error": "AI unavailable"}

    # sanitize
    try:
        analysis = {
            "executive_summary": str(parsed["executive_summary"])[:1200],
            "strengths": [str(s)[:240] for s in parsed["strengths"]][:6],
            "objections": [str(s)[:240] for s in parsed["objections"]][:5],
            "recommendations": [str(s)[:240] for s in parsed["recommendations"]][:6],
            "intent_level": max(0, min(100, int(parsed["intent_level"]))),
        }
    except Exception:
        return {"ok": False, "ai": False, "ai_analysis": lead.get("ai_analysis"), "error": "AI parse error"}

    await db.leads.update_one({"id": lead_id}, {"$set": {"ai_analysis": analysis}})
    return {"ok": True, "ai": True, "ai_analysis": analysis}


@api_router.get("/chats/{match_id}/suggestions")
async def chat_suggestions(match_id: str):
    m = await db.matches.find_one({"id": match_id}, {"_id": 0})
    if not m:
        raise HTTPException(status_code=404, detail="Match not found")
    lead = await db.leads.find_one({"id": m["lead_id"]}, {"_id": 0})
    first_name = lead["name"].split(" ")[0]
    zone = lead["desired_zones"][0]
    budget_label = f"${lead['budget_min']//1_000_000}M-${lead['budget_max']//1_000_000}M"

    # try Gemini first
    system = (
        "Eres un coach de ventas para brokers inmobiliarios premium. "
        "Devuelves UNICAMENTE un array JSON válido (sin markdown, sin texto extra) con EXACTAMENTE 5 strings, "
        "cada uno una sugerencia de mensaje en español que el broker puede enviar al lead. "
        "Cada mensaje debe ser breve (< 160 caracteres), usar el nombre del lead y mencionar zona o presupuesto cuando sea natural. "
        "No usar emojis."
    )
    user = (
        f"Lead: {lead['name']}, presupuesto {budget_label} MXN, zona objetivo {zone}, "
        f"tipo {lead['property_type']}, urgencia {lead['urgency']}, score {lead['score']}. "
        f"Genera 5 mensajes de apertura distintos (saludo, propuesta de tour, opción off-market, descubrimiento de necesidades, financiamiento)."
    )
    raw = await _ai_chat(system, user, session_id=f"chat-suggest-{match_id}")
    arr = _extract_json_array(raw) if raw else None
    if arr and isinstance(arr, list) and all(isinstance(x, str) for x in arr) and len(arr) >= 3:
        suggestions = [s.strip()[:200] for s in arr][:5]
        # pad with templated if fewer than 5
        if len(suggestions) < 5:
            suggestions += _fallback_suggestions(first_name, zone, budget_label)[: 5 - len(suggestions)]
        return {"suggestions": suggestions, "ai": True}

    return {"suggestions": _fallback_suggestions(first_name, zone, budget_label), "ai": False}


def _fallback_suggestions(first_name: str, zone: str, budget_label: str) -> List[str]:
    return [
        f"Hola {first_name}, vi que buscas en {zone}. Tengo 3 propiedades que se ajustan a tu rango de {budget_label}.",
        f"¿Te gustaría agendar un tour este fin de semana en {zone}?",
        f"Tengo una opción exclusiva off-market que coincide con tu perfil. ¿Te interesa saber más?",
        f"¿Qué es lo más importante para ti: ubicación, metros o amenities?",
        f"Perfecto, podemos ajustar el presupuesto con financiamiento a 20 años. ¿Tienes pre-aprobación?",
    ]


# ------------------------- Boost / Spotlight (mock monetization) -------------------------
class BoostRequest(BaseModel):
    tier: Literal["spotlight", "premium", "elite"]


BOOST_PLANS = {
    "spotlight": {"label": "Spotlight 24h", "price_usd": 29, "duration_hours": 24, "multiplier": 2.0},
    "premium":   {"label": "Premium 7 días", "price_usd": 59, "duration_hours": 24 * 7, "multiplier": 3.5},
    "elite":     {"label": "Elite 30 días",  "price_usd": 99, "duration_hours": 24 * 30, "multiplier": 6.0},
}


@api_router.get("/boost/plans")
async def boost_plans():
    return {"plans": BOOST_PLANS}


@api_router.post("/leads/{lead_id}/boost")
async def boost_lead(lead_id: str, body: BoostRequest):
    lead = await db.leads.find_one({"id": lead_id}, {"_id": 0})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    plan = BOOST_PLANS.get(body.tier)
    if not plan:
        raise HTTPException(status_code=400, detail="Invalid tier")
    boost = {
        "id": str(uuid.uuid4()),
        "lead_id": lead_id,
        "tier": body.tier,
        "plan": plan,
        "activated_at": datetime.now(timezone.utc),
        "expires_at": datetime.now(timezone.utc) + timedelta(hours=plan["duration_hours"]),
        "status": "active",
        "mocked": True,
    }
    await db.boosts.insert_one(dict(boost))
    boost["activated_at"] = boost["activated_at"].isoformat()
    boost["expires_at"] = boost["expires_at"].isoformat()
    return {"ok": True, "boost": boost}


@api_router.get("/boost/active")
async def active_boosts():
    now = datetime.now(timezone.utc)
    docs = await db.boosts.find({"expires_at": {"$gte": now}}, {"_id": 0}).sort("activated_at", -1).to_list(50)
    out = []
    for b in docs:
        for k in ("activated_at", "expires_at"):
            if isinstance(b.get(k), datetime):
                b[k] = b[k].isoformat()
        out.append(b)
    return {"active": out}


# ------------------------- Notifications (in-app banner) -------------------------
@api_router.get("/notifications/hot_leads")
async def hot_lead_notifications(min_score: int = 90, limit: int = 5):
    """Return high-score, unswiped leads as banner-ready notifications."""
    swiped_cursor = db.swipes.find({}, {"_id": 0, "lead_id": 1})
    swiped_ids = [s["lead_id"] async for s in swiped_cursor]

    seen = await db.notifications_seen.find({}, {"_id": 0, "lead_id": 1}).to_list(500)
    seen_ids = [s["lead_id"] for s in seen]

    excluded = list(set(swiped_ids + seen_ids))
    q: dict = {"score": {"$gte": min_score}}
    if excluded:
        q["id"] = {"$nin": excluded}

    docs = await db.leads.find(q, {"_id": 0}).sort("score", -1).limit(limit).to_list(limit)
    out = []
    for d in docs:
        out.append({
            "lead_id": d["id"],
            "name": d["name"],
            "score": d["score"],
            "headshot": d["headshot"],
            "urgency": d["urgency"],
            "budget_min": d["budget_min"],
            "budget_max": d["budget_max"],
            "zone": d["desired_zones"][0] if d.get("desired_zones") else "",
            "title": "🔥 Lead caliente disponible",
            "subtitle": f"{d['name'].split(' ')[0]} · score {d['score']}/100",
        })
    return {"notifications": out, "count": len(out)}


@api_router.post("/notifications/dismiss")
async def dismiss_notification(payload: dict):
    lead_id = payload.get("lead_id")
    if not lead_id:
        raise HTTPException(status_code=400, detail="lead_id required")
    await db.notifications_seen.update_one(
        {"lead_id": lead_id},
        {"$set": {"lead_id": lead_id, "seen_at": datetime.now(timezone.utc)}},
        upsert=True,
    )
    return {"ok": True}


class PushTokenIn(BaseModel):
    token: str
    platform: Literal["ios", "android", "web"] = "ios"


@api_router.post("/notifications/register_push")
async def register_push_token(body: PushTokenIn):
    """Stores Expo push token for production push delivery."""
    await db.push_tokens.update_one(
        {"token": body.token},
        {"$set": {"token": body.token, "platform": body.platform, "registered_at": datetime.now(timezone.utc)}},
        upsert=True,
    )
    return {"ok": True}


# ------------------------- Existing endpoints continue below -------------------------



@api_router.get("/dashboard")
async def get_dashboard():
    total_leads = await db.leads.count_documents({})
    swipes_total = await db.swipes.count_documents({})
    likes = await db.swipes.count_documents({"action": {"$in": ["like", "superlike"]}})
    superlikes = await db.swipes.count_documents({"action": "superlike"})
    dislikes = await db.swipes.count_documents({"action": "dislike"})
    matches_total = await db.matches.count_documents({})
    messages_total = await db.messages.count_documents({"sender": "broker"})

    # weekly swipes (last 7 days bucket count)
    week_ago = datetime.now(timezone.utc) - timedelta(days=7)
    week_swipes = await db.swipes.count_documents({"created_at": {"$gte": week_ago}})

    conversion_rate = round((matches_total / likes * 100), 1) if likes > 0 else 0.0

    # hot leads = top 5 leads by score not swiped yet
    swiped_cursor = db.swipes.find({}, {"_id": 0, "lead_id": 1})
    swiped_ids = [s["lead_id"] async for s in swiped_cursor]
    q = {"id": {"$nin": swiped_ids}} if swiped_ids else {}
    hot = await db.leads.find(q, {"_id": 0, "id": 1, "name": 1, "score": 1, "urgency": 1, "headshot": 1, "budget_min": 1, "budget_max": 1, "desired_zones": 1}).sort("score", -1).limit(5).to_list(5)

    # 7-day activity chart: swipes per day
    chart = []
    for i in range(6, -1, -1):
        day_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=i)
        day_end = day_start + timedelta(days=1)
        c = await db.swipes.count_documents({"created_at": {"$gte": day_start, "$lt": day_end}})
        chart.append({"day": day_start.strftime("%a"), "count": c})

    return {
        "total_leads": total_leads,
        "swipes_total": swipes_total,
        "week_swipes": week_swipes,
        "likes": likes,
        "superlikes": superlikes,
        "dislikes": dislikes,
        "matches_total": matches_total,
        "messages_sent": messages_total,
        "conversion_rate": conversion_rate,
        "hot_leads": hot,
        "chart": chart,
    }


# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def _startup():
    try:
        n = await _seed_if_empty()
        logger.info(f"Seed check OK, leads present: {n}")
    except Exception as e:
        logger.error(f"Seed error: {e}")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
