import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { HubShell } from '../components/HubShell';
import { UNIFIED_HUBS } from '../constants/modules';

import { ScholarModule, EstudiantesDirectoryModule, EstructuraAcademicaModule } from './ScholarModule';
import { ListadosModule, AsistenciaEstudiantesModule, PlanesEstudioModule, NotasParcialesModule, NovedadesNotasModule } from './AcademicModules';
import { SubirDocumentosModule, AaeModule, ActasModule } from './DocumentsAndActasModules';
import { TernaConvivenciaModule, JustificacionesModule, PiarModule, FormatosAtencionModule, UsoImagenesModule } from './ConvivenciaAndSupportModules';
import { AsistenciaDocenteModule, IncidentesDocentesModule, PermisosDocentesModule, IncapacidadesModule, EvaluacionDesempenoModule } from './TalentoHumanoModules';
import { RegistrarFirmaModule, ConfiguracionModule, GestionUsuariosModule, GestionEstudiantesModule, ProcesoElectoralModule, MisionExcelenciaModule, SolicitudesCupoModule } from './AdminAndElectoralModules';
import {
  PlanillaSinacModule,
  CargaAcademicaModule,
  EstadisticasGerencialesModule,
  ObservadorVirtualModule,
  BancoIndicadoresModule,
  RecuperacionesModule,
  CertificadosLibroModule,
  RespaldosPlanillaModule,
} from './SinacModules';
import { CarnetModule } from './CarnetModule';
import { SinacStudentsModule } from './SinacStudentsModule';
import { ControlIngresoModule } from './ControlIngresoModule';

export function UnifiedHubRouter({ hubId, initialTab, user, config, summary, onBack, onNavigate, onUserUpdate, onConfigUpdate, refreshSummary, onOpenKiosk }) {
  const hub = UNIFIED_HUBS.find((h) => h.id === hubId) || UNIFIED_HUBS[0];
  const allowedTabs = hub.subTools.filter((t) => t.roles.includes(user.role));

  const resolveInitial = () => {
    if (initialTab && allowedTabs.some((t) => t.tab === initialTab)) return initialTab;
    if (allowedTabs.length === 1) return allowedTabs[0].tab;
    return ''; // Show icon-card folder view by default!
  };

  const [activeTab, setActiveTab] = useState(resolveInitial);

  useEffect(() => {
    setActiveTab(resolveInitial());
  }, [hubId, initialTab, user.role]);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    if (onNavigate) onNavigate(hubId, nextTab);
  };

  // Al abrir "Subir Documentos" o "Justificaciones Inasistencias" se marca como vista la notificación para este usuario
  useEffect(() => {
    const keyMap = {
      'documentos-hub:subir': 'documents_seen',
      'asistencia-hub:justificaciones': 'justifications_seen',
    };
    const seenKey = keyMap[`${hubId}:${activeTab}`];
    if (seenKey) {
      api('/api/notifications/mark-seen', { method: 'POST', body: { key: seenKey } })
        .then(() => refreshSummary?.())
        .catch(() => {});
    }
  }, [hubId, activeTab]);

  if (hubId === 'scholar') {
    return (
      <HubShell title={hub.title} subtitle={hub.desc} subTools={allowedTabs} activeTab="scholar" onTabChange={setActiveTab} onBack={onBack}>
        <ScholarModule user={user} config={config} summary={summary} onBack={onBack} onNavigate={onNavigate} refreshSummary={refreshSummary} />
      </HubShell>
    );
  }
  if (hubId === 'admisiones') {
    return (
      <HubShell title={hub.title} subtitle={hub.desc} subTools={allowedTabs} activeTab="cupos" onTabChange={setActiveTab} onBack={onBack}>
        <SolicitudesCupoModule onBack={onBack} refreshSummary={refreshSummary} />
      </HubShell>
    );
  }
  if (hubId === 'estadisticas-hub') {
    return (
      <HubShell title={hub.title} subtitle={hub.desc} subTools={allowedTabs} activeTab="stats" onTabChange={setActiveTab} onBack={onBack}>
        <EstadisticasGerencialesModule onBack={onBack} />
      </HubShell>
    );
  }

  return (
    <HubShell
      title={hub.title}
      subtitle={hub.desc}
      subTools={allowedTabs}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      onBack={onBack}
      summary={summary}
    >
      {/* 1. Calificaciones y Planillas */}
      {hubId === 'calificaciones' && activeTab === 'planilla' && <PlanillaSinacModule user={user} onBack={onBack} />}
      {hubId === 'calificaciones' && activeTab === 'parciales' && <NotasParcialesModule onBack={onBack} />}
      {hubId === 'calificaciones' && activeTab === 'recuperaciones' && <RecuperacionesModule onBack={onBack} />}
      {hubId === 'calificaciones' && activeTab === 'indicadores' && <BancoIndicadoresModule onBack={onBack} />}
      {hubId === 'calificaciones' && activeTab === 'novedades' && <NovedadesNotasModule user={user} onBack={onBack} refreshSummary={refreshSummary} />}

      {/* 2. Estudiantes, Listados y Certificados */}
      {hubId === 'estudiantes-hub' && activeTab === 'directorio' && <EstudiantesDirectoryModule onBack={onBack} />}
      {hubId === 'estudiantes-hub' && activeTab === 'listados' && <ListadosModule onBack={onBack} />}
      {hubId === 'estudiantes-hub' && activeTab === 'matricula' && <SinacStudentsModule onBack={onBack} onNavigate={onNavigate} />}
      {hubId === 'estudiantes-hub' && activeTab === 'certificados' && <CertificadosLibroModule onBack={onBack} />}
      {hubId === 'estudiantes-hub' && activeTab === 'carnets' && <CarnetModule user={user} onBack={onBack} />}

      {/* 4. Asistencia y Justificaciones */}
      {hubId === 'asistencia-hub' && activeTab === 'ingreso' && <ControlIngresoModule user={user} onBack={onBack} onOpenKiosk={onOpenKiosk} />}
      {hubId === 'asistencia-hub' && activeTab === 'asistencia' && <AsistenciaEstudiantesModule onBack={onBack} />}
      {hubId === 'asistencia-hub' && activeTab === 'justificaciones' && <JustificacionesModule onBack={onBack} />}

      {/* 5. Convivencia, Observador y Atención */}
      {hubId === 'convivencia-hub' && activeTab === 'observador' && <ObservadorVirtualModule user={user} onBack={onBack} />}
      {hubId === 'convivencia-hub' && activeTab === 'terna' && <TernaConvivenciaModule onBack={onBack} />}
      {hubId === 'convivencia-hub' && activeTab === 'atencion' && <FormatosAtencionModule onBack={onBack} />}
      {hubId === 'convivencia-hub' && activeTab === 'imagenes' && <UsoImagenesModule onBack={onBack} />}

      {/* 6. Inclusión y Apoyo (PIAR) */}
      {hubId === 'inclusion-piar' && activeTab === 'piar' && <PiarModule mode="piar" onBack={onBack} />}
      {hubId === 'inclusion-piar' && activeTab === 'apoyo' && <PiarModule mode="docente-apoyo" onBack={onBack} />}

      {/* 7. Documentos, Planes y Acuerdos */}
      {hubId === 'documentos-hub' && activeTab === 'subir' && <SubirDocumentosModule onBack={onBack} />}
      {hubId === 'documentos-hub' && activeTab === 'planes' && <PlanesEstudioModule onBack={onBack} onNavigate={() => setActiveTab('subir')} />}
      {hubId === 'documentos-hub' && activeTab === 'aae' && <AaeModule onBack={onBack} />}

      {/* 8. Actas y Reuniones */}
      {hubId === 'actas-hub' && activeTab && <ActasModule categoria={activeTab} onBack={onBack} />}

      {/* 9. Permisos, Licencias e Incidentes */}
      {hubId === 'talento-permisos' && activeTab === 'permisos' && <PermisosDocentesModule user={user} onBack={onBack} refreshSummary={refreshSummary} />}
      {hubId === 'talento-permisos' && activeTab === 'incapacidades' && <IncapacidadesModule onBack={onBack} />}
      {hubId === 'talento-permisos' && activeTab === 'incidentes' && <IncidentesDocentesModule user={user} onBack={onBack} />}

      {/* 10. Asistencia y Evaluación Docente */}
      {hubId === 'talento-evaluacion' && activeTab === 'asistencia-docente' && <AsistenciaDocenteModule onBack={onBack} />}
      {hubId === 'talento-evaluacion' && activeTab === 'evaluacion-1278' && <EvaluacionDesempenoModule user={user} onBack={onBack} />}

      {/* 11. Carga Académica, Períodos y Áreas */}
      {hubId === 'estructura-hub' && activeTab === 'carga' && <CargaAcademicaModule onBack={onBack} />}
      {hubId === 'estructura-hub' && activeTab === 'asignaturas' && <EstructuraAcademicaModule onBack={onBack} />}

      {/* 14. Misión Excelencia y Electoral */}
      {hubId === 'evaluacion-electoral' && activeTab === 'icfes' && <MisionExcelenciaModule onBack={onBack} />}
      {hubId === 'evaluacion-electoral' && activeTab === 'electoral' && <ProcesoElectoralModule onBack={onBack} />}

      {/* 15. Mi Perfil, Firma y Configuración */}
      {hubId === 'sistema-perfil' && activeTab === 'firma' && <RegistrarFirmaModule user={user} onBack={onBack} onUserUpdate={onUserUpdate} refreshSummary={refreshSummary} />}
      {hubId === 'sistema-perfil' && activeTab === 'config' && <ConfiguracionModule user={user} config={config} onBack={onBack} onUserUpdate={onUserUpdate} onConfigUpdate={onConfigUpdate} />}
      {hubId === 'sistema-perfil' && activeTab === 'respaldos' && <RespaldosPlanillaModule onBack={onBack} />}
      {hubId === 'sistema-perfil' && activeTab === 'usuarios' && <GestionUsuariosModule onBack={onBack} />}
    </HubShell>
  );
}
