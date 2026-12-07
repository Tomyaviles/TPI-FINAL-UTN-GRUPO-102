<<<<<<< HEAD
import ModuloPendiente from "@/components/ModuloPendiente";
import { requerirRol } from "@/lib/auth";

export default async function IngresoPage() {
  await requerirRol(["admin", "recepcion", "socio"]);
=======
'use client';

import { useState, useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function PantallaRecepcion({ sedeId }: { sedeId: string }) {
  const [dni, setDni] = useState('');
  const [loading, setLoading] = useState(false);
  const [estado, setEstado] = useState<{
    tipo: 'exito' | 'error' | null;
    mensaje: string;
    socio?: { nombre: string; apellido: string; fecha_vencimiento: string };
  }>({ tipo: null, mensaje: '' });

  const inputRef = useRef<HTMLInputElement>(null);

  // Mantiene el foco en el input automaticamente para agilizar el siguiente escaneo
  useEffect(() => {
    inputRef.current?.focus();
  }, [estado]);

  const handleVerificarIngreso = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dni.trim()) return;

    setLoading(true);
    setEstado({ tipo: null, mensaje: '' });
    const supabase = createClient();

    try {
      // 1. Buscar socio por DNI
      const { data: socio, error: socioError } = await supabase
        .from('socios')
        .select('id, nombre, apellido, fecha_vencimiento, estado')
        .eq('dni', dni.trim())
        .single();

      if (socioError || !socio) {
        setEstado({
          tipo: 'error',
          mensaje: 'Socio no encontrado con ese DNI.',
        });
        setLoading(false);
        setDni('');
        return;
      }

      // 2. Validar si la cuota está al día (comparar fecha_vencimiento con hoy)
      const hoy = new Date().toISOString().split('T')[0];
      const estaAlDia = socio.fecha_vencimiento >= hoy;

      if (!estaAlDia) {
        setEstado({
          tipo: 'error',
          mensaje: `Acceso denegado: Cuota vencida el ${new Date(socio.fecha_vencimiento).toLocaleDateString()}.`,
          socio,
        });
        setLoading(false);
        setDni('');
        return;
      }

      // 3. Registrar la asistencia en la tabla creada en Supabase
      const { error: asistenciaError } = await supabase
        .from('asistencias')
        .insert({
          socio_id: socio.id,
          sede_id: sedeId,
        });

      if (asistenciaError) {
        throw asistenciaError;
      }

      // 4. Éxito -> Cartel Verde
      setEstado({
        tipo: 'exito',
        mensaje: `¡Acceso Permitido! Bienvenido/a, ${socio.nombre} ${socio.apellido}.`,
        socio,
      });
    } catch (err: any) {
      setEstado({
        tipo: 'error',
        mensaje: 'Error al procesar el ingreso: ' + err.message,
      });
    } finally {
      setLoading(false);
      setDni('');
    }
  };
>>>>>>> 1a1dfe4 (feat: avance en interfaz de ingresos, falta funciones en el supa)

  return (
    <div className="max-w-xl mx-auto p-6 bg-white rounded-xl shadow-lg mt-10">
      <h1 className="text-2xl font-bold mb-4 text-gray-800 text-center">
        Control de Acceso - Recepción
      </h1>

      <form onSubmit={handleVerificarIngreso} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Ingrese DNI o escanee código QR:
          </label>
          <input
            ref={inputRef}
            type="text"
            value={dni}
            onChange={(e) => setDni(e.target.value)}
            placeholder="Ej. 38492819"
            disabled={loading}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg text-lg focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 text-white py-3 rounded-lg font-semibold hover:bg-blue-700 transition disabled:opacity-50"
        >
          {loading ? 'Verificando...' : 'Verificar Ingreso (Enter)'}
        </button>
      </form>

      {/* Cartel de Validación Visual Inmediata */}
      {estado.tipo && (
        <div
          className={`mt-6 p-6 rounded-xl text-center transition-all ${
            estado.tipo === 'exito'
              ? 'bg-green-100 border-2 border-green-500 text-green-900'
              : 'bg-red-100 border-2 border-red-500 text-red-900'
          }`}
        >
          <h2 className="text-3xl font-extrabold mb-2 tracking-wide">
            {estado.tipo === 'exito' ? 'ACCESO PERMITIDO' : 'ACCESO DENEGADO'}
          </h2>
          <p className="text-lg font-medium">{estado.mensaje}</p>
        </div>
      )}
    </div>
  );
}
