import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import './App.css'

type Categoria = {
  id: number
  nombre: string
  color: string
}

type Tarea = {
  id: number
  texto: string
  completada: boolean
  categoriaId: number | null
}

type Modo = 'login' | 'registro' | 'verificar' | 'olvide' | 'restablecer'
type Filtro = 'todas' | 'sin' | number
type Pantalla = 'tareas' | 'perfil'

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api'
const MS_AVISO_LENTO = 2500
const COLORES = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#14b8a6',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
]

function llamar(
  ruta: string,
  opciones: RequestInit = {},
  token: string | null = null
) {
  return fetch(`${API}${ruta}`, {
    ...opciones,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  })
}

function limpiarSesion() {
  localStorage.removeItem('token')
  localStorage.removeItem('email')
}

function App() {
  const [token, setToken] = useState<string | null>(
    localStorage.getItem('token')
  )
  const [emailSesion, setEmailSesion] = useState<string | null>(
    localStorage.getItem('email')
  )
  const [pantalla, setPantalla] = useState<Pantalla>('tareas')
  const [tareas, setTareas] = useState<Tarea[]>([])
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [texto, setTexto] = useState('')
  const [categoriaTarea, setCategoriaTarea] = useState('')
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [nombreCategoria, setNombreCategoria] = useState('')
  const [colorCategoria, setColorCategoria] = useState(COLORES[5])

  const [nombreUsuario, setNombreUsuario] = useState<string | null>(null)
  const [nombreEditado, setNombreEditado] = useState('')
  const [guardandoNombre, setGuardandoNombre] = useState(false)
  const [errorNombre, setErrorNombre] = useState('')
  const [mensajeNombre, setMensajeNombre] = useState('')

  const [passwordActual, setPasswordActual] = useState('')
  const [passwordNueva, setPasswordNueva] = useState('')
  const [passwordRepetida, setPasswordRepetida] = useState('')
  const [errorPassword, setErrorPassword] = useState('')
  const [mensajePassword, setMensajePassword] = useState('')
  const [cambiandoPassword, setCambiandoPassword] = useState(false)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [codigo, setCodigo] = useState('')
  const [passwordConfirmacion, setPasswordConfirmacion] = useState('')
  const [modo, setModo] = useState<Modo>('login')
  const [error, setError] = useState('')
  const [mensaje, setMensaje] = useState('')

  const [cargando, setCargando] = useState(false)
  const [conectando, setConectando] = useState(false)

  useEffect(() => {
    if (!token) return

    const temporizador = setTimeout(() => setConectando(true), MS_AVISO_LENTO)

    Promise.all([
      llamar('/tareas', {}, token),
      llamar('/categorias', {}, token),
      llamar('/perfil', {}, token),
    ])
      .then(async ([resTareas, resCategorias, resPerfil]) => {
        if (resTareas.status === 401 || resCategorias.status === 401) {
          limpiarSesion()
          setToken(null)
          return
        }
        setTareas(resTareas.ok ? await resTareas.json() : [])
        setCategorias(resCategorias.ok ? await resCategorias.json() : [])

        const perfil = resPerfil.ok ? await resPerfil.json() : null
        setNombreUsuario(perfil?.nombre ?? null)
        setNombreEditado(perfil?.nombre ?? '')
      })
      .catch(() => setError('No pudimos conectar con el servidor.'))
      .finally(() => {
        clearTimeout(temporizador)
        setConectando(false)
      })
  }, [token])

  async function conAviso(peticion: Promise<Response>) {
    const temporizador = setTimeout(() => setConectando(true), MS_AVISO_LENTO)
    try {
      return await peticion
    } finally {
      clearTimeout(temporizador)
      setConectando(false)
    }
  }

  function cambiarModo(nuevo: Modo) {
    setModo(nuevo)
    setError('')
    setMensaje('')
  }

  function iniciarSesion(datos: { token: string; email: string }) {
    localStorage.setItem('token', datos.token)
    localStorage.setItem('email', datos.email)
    setToken(datos.token)
    setEmailSesion(datos.email)
    setPantalla('tareas')
    setEmail('')
    setPassword('')
    setCodigo('')
    setError('')
    setMensaje('')
  }

  function cerrarSesion() {
    limpiarSesion()
    setToken(null)
    setEmailSesion(null)
    setTareas([])
    setCategorias([])
    setFiltro('todas')
    setPantalla('tareas')
    setNombreUsuario(null)
    setNombreEditado('')
    setErrorNombre('')
    setMensajeNombre('')
    setPasswordActual('')
    setPasswordNueva('')
    setPasswordRepetida('')
    setErrorPassword('')
    setMensajePassword('')
    setModo('login')
  }

  function abrirPerfil() {
    setErrorNombre('')
    setMensajeNombre('')
    setErrorPassword('')
    setMensajePassword('')
    setNombreEditado(nombreUsuario ?? '')
    setPantalla('perfil')
  }

  function sesionVencida(respuesta: Response) {
    if (respuesta.status !== 401) return false
    cerrarSesion()
    return true
  }

  async function enviarCredenciales(e: FormEvent) {
    e.preventDefault()
    setError('')
    setMensaje('')
    setCargando(true)

    try {
      const ruta = modo === 'login' ? '/login' : '/registro'
      const respuesta = await conAviso(
        llamar(ruta, {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        })
      )
      const datos = await respuesta.json().catch(() => ({}))

      if (
        modo === 'login' &&
        respuesta.status === 403 &&
        datos.requiereVerificacion
      ) {
        setPassword('')
        setModo('verificar')
        setMensaje(
          'Tu cuenta todavía no está verificada. Ingresá el código que te enviamos o pedí uno nuevo.'
        )
        return
      }

      if (!respuesta.ok) {
        setError(
          datos.error ?? 'No se pudo completar la operación. Probá de nuevo.'
        )
        return
      }

      if (modo === 'login') {
        iniciarSesion(datos)
        return
      }

      setPassword('')
      setModo('verificar')
      setMensaje(`${datos.mensaje}. Revisá la casilla de ${datos.email}.`)
    } catch {
      setError('No pudimos conectar con el servidor. Probá de nuevo.')
    } finally {
      setCargando(false)
    }
  }

  async function verificarCodigo(e: FormEvent) {
    e.preventDefault()
    setError('')
    setCargando(true)

    try {
      const respuesta = await conAviso(
        llamar('/verificar', {
          method: 'POST',
          body: JSON.stringify({ email, codigo }),
        })
      )
      const datos = await respuesta.json().catch(() => ({}))

      if (!respuesta.ok) {
        setError(datos.error ?? 'No se pudo verificar. Probá de nuevo.')
        return
      }

      iniciarSesion(datos)
    } catch {
      setError('No pudimos conectar con el servidor. Probá de nuevo.')
    } finally {
      setCargando(false)
    }
  }

  async function reenviarCodigo() {
    setError('')
    setMensaje('')
    setCargando(true)

    try {
      const respuesta = await conAviso(
        llamar('/reenviar', {
          method: 'POST',
          body: JSON.stringify({ email }),
        })
      )
      const datos = await respuesta.json().catch(() => ({}))

      if (!respuesta.ok) {
        setError(datos.error ?? 'No pudimos enviar el correo. Probá de nuevo.')
        return
      }
      setMensaje(datos.mensaje ?? '')
    } catch {
      setError('No pudimos conectar con el servidor. Probá de nuevo.')
    } finally {
      setCargando(false)
    }
  }

  async function guardarNombre(e: FormEvent) {
    e.preventDefault()
    setErrorNombre('')
    setMensajeNombre('')
    setGuardandoNombre(true)

    try {
      const respuesta = await conAviso(
        llamar(
          '/perfil',
          { method: 'PATCH', body: JSON.stringify({ nombre: nombreEditado }) },
          token
        )
      )
      if (sesionVencida(respuesta)) return

      const datos = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) {
        setErrorNombre(datos.error ?? 'No se pudo guardar el nombre.')
        return
      }

      setNombreUsuario(datos.nombre ?? null)
      setNombreEditado(datos.nombre ?? '')
      setMensajeNombre(datos.nombre ? 'Nombre actualizado.' : 'Nombre eliminado.')
    } catch {
      setErrorNombre('No pudimos conectar con el servidor.')
    } finally {
      setGuardandoNombre(false)
    }
  }

  async function cambiarPassword(e: FormEvent) {
    e.preventDefault()
    setErrorPassword('')
    setMensajePassword('')

    if (passwordNueva.length < 8) {
      setErrorPassword('La contraseña nueva debe tener al menos 8 caracteres.')
      return
    }
    if (passwordNueva !== passwordRepetida) {
      setErrorPassword('Las contraseñas nuevas no coinciden.')
      return
    }

    setCambiandoPassword(true)
    try {
      const respuesta = await conAviso(
        llamar(
          '/cambiar-password',
          {
            method: 'POST',
            body: JSON.stringify({
              actual: passwordActual,
              nueva: passwordNueva,
            }),
          },
          token
        )
      )
      if (sesionVencida(respuesta)) return

      const datos = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) {
        setErrorPassword(datos.error ?? 'No se pudo cambiar la contraseña.')
        return
      }

      setMensajePassword('Contraseña actualizada.')
      setPasswordActual('')
      setPasswordNueva('')
      setPasswordRepetida('')
    } catch {
      setErrorPassword('No pudimos conectar con el servidor.')
    } finally {
      setCambiandoPassword(false)
    }
  }

  async function pedirCodigoRestablecimiento(e?: FormEvent) {
    e?.preventDefault()
    setError('')
    setMensaje('')
    setCargando(true)

    try {
      const respuesta = await conAviso(
        llamar('/olvide-password', {
          method: 'POST',
          body: JSON.stringify({ email }),
        })
      )
      const datos = await respuesta.json().catch(() => ({}))

      if (!respuesta.ok) {
        setError(datos.error ?? 'No se pudo enviar el pedido. Probá de nuevo.')
        return
      }

      setModo('restablecer')
      setMensaje(datos.mensaje ?? '')
    } catch {
      setError('No pudimos conectar con el servidor. Probá de nuevo.')
    } finally {
      setCargando(false)
    }
  }

  async function restablecerPassword(e: FormEvent) {
    e.preventDefault()
    setError('')

    if (password.length < 8) {
      setError('La contraseña nueva debe tener al menos 8 caracteres.')
      return
    }
    if (password !== passwordConfirmacion) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setCargando(true)
    try {
      const respuesta = await conAviso(
        llamar('/restablecer-password', {
          method: 'POST',
          body: JSON.stringify({ email, codigo, nueva: password }),
        })
      )
      const datos = await respuesta.json().catch(() => ({}))

      if (!respuesta.ok) {
        setError(datos.error ?? 'No se pudo cambiar la contraseña.')
        return
      }

      setCodigo('')
      setPassword('')
      setPasswordConfirmacion('')
      setModo('login')
      setMensaje('Contraseña actualizada. Ya podés iniciar sesión con la nueva.')
    } catch {
      setError('No pudimos conectar con el servidor. Probá de nuevo.')
    } finally {
      setCargando(false)
    }
  }

  async function agregarTarea(e: FormEvent) {
    e.preventDefault()
    const limpio = texto.trim()
    if (limpio === '') return

    try {
      const respuesta = await conAviso(
        llamar(
          '/tareas',
          {
            method: 'POST',
            body: JSON.stringify({
              texto: limpio,
              categoriaId: categoriaTarea === '' ? null : Number(categoriaTarea),
            }),
          },
          token
        )
      )
      if (sesionVencida(respuesta) || !respuesta.ok) return

      const nueva: Tarea = await respuesta.json()
      setTareas([...tareas, nueva])
      setTexto('')
    } catch {
      setError('No pudimos conectar con el servidor.')
    }
  }

  async function alternarCompletada(id: number) {
    const tarea = tareas.find((t) => t.id === id)
    if (!tarea) return
    const nuevoValor = !tarea.completada
    const anteriores = tareas

    setTareas(
      tareas.map((t) => (t.id === id ? { ...t, completada: nuevoValor } : t))
    )

    try {
      const respuesta = await conAviso(
        llamar(
          `/tareas/${id}`,
          { method: 'PATCH', body: JSON.stringify({ completada: nuevoValor }) },
          token
        )
      )
      if (sesionVencida(respuesta)) return
      if (!respuesta.ok) setTareas(anteriores)
    } catch {
      setTareas(anteriores)
    }
  }

  async function cambiarCategoria(id: number, categoriaId: number | null) {
    const anteriores = tareas
    setTareas(tareas.map((t) => (t.id === id ? { ...t, categoriaId } : t)))

    try {
      const respuesta = await conAviso(
        llamar(
          `/tareas/${id}`,
          { method: 'PATCH', body: JSON.stringify({ categoriaId }) },
          token
        )
      )
      if (sesionVencida(respuesta)) return
      if (!respuesta.ok) setTareas(anteriores)
    } catch {
      setTareas(anteriores)
    }
  }

  async function eliminarTarea(id: number) {
    const anteriores = tareas
    setTareas(tareas.filter((t) => t.id !== id))

    try {
      const respuesta = await conAviso(
        llamar(`/tareas/${id}`, { method: 'DELETE' }, token)
      )
      if (sesionVencida(respuesta)) return
      if (!respuesta.ok) setTareas(anteriores)
    } catch {
      setTareas(anteriores)
    }
  }

  async function agregarCategoria(e: FormEvent) {
    e.preventDefault()
    const nombre = nombreCategoria.trim()
    if (nombre === '') return
    setError('')

    try {
      const respuesta = await conAviso(
        llamar(
          '/categorias',
          {
            method: 'POST',
            body: JSON.stringify({ nombre, color: colorCategoria }),
          },
          token
        )
      )
      if (sesionVencida(respuesta)) return

      const datos = await respuesta.json().catch(() => ({}))
      if (!respuesta.ok) {
        setError(datos.error ?? 'No se pudo crear la categoría.')
        return
      }

      setCategorias([...categorias, datos])
      setNombreCategoria('')
    } catch {
      setError('No pudimos conectar con el servidor.')
    }
  }

  async function eliminarCategoria(categoria: Categoria) {
    const confirmado = window.confirm(
      `¿Eliminar la categoría "${categoria.nombre}"? Las tareas no se borran: quedan sin categoría.`
    )
    if (!confirmado) return

    const categoriasAnteriores = categorias
    const tareasAnteriores = tareas

    setCategorias(categorias.filter((c) => c.id !== categoria.id))
    setTareas(
      tareas.map((t) =>
        t.categoriaId === categoria.id ? { ...t, categoriaId: null } : t
      )
    )
    if (filtro === categoria.id) setFiltro('todas')

    try {
      const respuesta = await conAviso(
        llamar(`/categorias/${categoria.id}`, { method: 'DELETE' }, token)
      )
      if (sesionVencida(respuesta)) return
      if (!respuesta.ok) {
        setCategorias(categoriasAnteriores)
        setTareas(tareasAnteriores)
      }
    } catch {
      setCategorias(categoriasAnteriores)
      setTareas(tareasAnteriores)
    }
  }

  const avisoConexion = conectando ? (
    <div className="aviso" role="status">
      <span className="spinner" />
      Conectando con el servidor… la primera vez puede tardar hasta un minuto.
    </div>
  ) : null

  if (!token && modo === 'verificar') {
    return (
      <main className="tarjeta">
        {avisoConexion}
        <h1>Verificá tu correo</h1>
        <p className="subtitulo">
          Ingresá el código de 6 dígitos que te enviamos a {email}.
        </p>

        {mensaje && <p className="mensaje">{mensaje}</p>}

        <form className="formulario vertical" onSubmit={verificarCodigo}>
          <input
            value={codigo}
            inputMode="numeric"
            maxLength={6}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
            placeholder="Código de 6 dígitos"
          />
          <button
            className="primario"
            type="submit"
            disabled={codigo.length !== 6 || cargando}
          >
            {cargando && <span className="spinner" />}
            {cargando ? 'Verificando…' : 'Verificar'}
          </button>
        </form>

        {error && <p className="error">{error}</p>}

        <button className="enlace" onClick={reenviarCodigo} disabled={cargando}>
          Reenviar código
        </button>
        <button
          className="enlace"
          onClick={() => cambiarModo('login')}
          disabled={cargando}
        >
          Volver a iniciar sesión
        </button>
      </main>
    )
  }

  if (!token && modo === 'olvide') {
    return (
      <main className="tarjeta">
        {avisoConexion}
        <h1>Recuperar contraseña</h1>
        <p className="subtitulo">
          Ingresá tu email y te enviamos un código para elegir una contraseña
          nueva.
        </p>

        <form
          className="formulario vertical"
          onSubmit={pedirCodigoRestablecimiento}
        >
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
          />
          <button
            className="primario"
            type="submit"
            disabled={cargando || email.trim() === ''}
          >
            {cargando && <span className="spinner" />}
            {cargando ? 'Enviando…' : 'Enviar código'}
          </button>
        </form>

        {error && <p className="error">{error}</p>}

        <button
          className="enlace"
          onClick={() => cambiarModo('login')}
          disabled={cargando}
        >
          Volver a iniciar sesión
        </button>
      </main>
    )
  }

  if (!token && modo === 'restablecer') {
    return (
      <main className="tarjeta">
        {avisoConexion}
        <h1>Elegí una contraseña nueva</h1>
        <p className="subtitulo">
          Ingresá el código de 6 dígitos que te enviamos a {email} y tu
          contraseña nueva.
        </p>

        {mensaje && <p className="mensaje">{mensaje}</p>}

        <form className="formulario vertical" onSubmit={restablecerPassword}>
          <input
            value={codigo}
            inputMode="numeric"
            maxLength={6}
            onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))}
            placeholder="Código de 6 dígitos"
          />
          <input
            type="password"
            value={password}
            autoComplete="new-password"
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Contraseña nueva (mínimo 8 caracteres)"
          />
          <input
            type="password"
            value={passwordConfirmacion}
            autoComplete="new-password"
            onChange={(e) => setPasswordConfirmacion(e.target.value)}
            placeholder="Repetir la contraseña nueva"
          />
          <button
            className="primario"
            type="submit"
            disabled={codigo.length !== 6 || cargando}
          >
            {cargando && <span className="spinner" />}
            {cargando ? 'Guardando…' : 'Cambiar contraseña'}
          </button>
        </form>

        {error && <p className="error">{error}</p>}

        <button
          className="enlace"
          onClick={() => pedirCodigoRestablecimiento()}
          disabled={cargando}
        >
          Reenviar código
        </button>
        <button
          className="enlace"
          onClick={() => cambiarModo('login')}
          disabled={cargando}
        >
          Volver a iniciar sesión
        </button>
      </main>
    )
  }

  if (!token) {
    const textoBoton =
      modo === 'login'
        ? cargando
          ? 'Ingresando…'
          : 'Entrar'
        : cargando
          ? 'Registrando…'
          : 'Registrarme'

    return (
      <main className="tarjeta">
        {avisoConexion}
        <h1>{modo === 'login' ? 'Iniciar sesión' : 'Crear cuenta'}</h1>
        <p className="subtitulo">
          {modo === 'login'
            ? 'Entrá para ver tus tareas.'
            : 'Registrate para guardar tus tareas.'}
        </p>

        {mensaje && <p className="mensaje">{mensaje}</p>}

        <form className="formulario vertical" onSubmit={enviarCredenciales}>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Contraseña (mínimo 8 caracteres)"
          />
          <button className="primario" type="submit" disabled={cargando}>
            {cargando && <span className="spinner" />}
            {textoBoton}
          </button>
        </form>

        {error && <p className="error">{error}</p>}

        {modo === 'login' && (
          <button
            type="button"
            className="enlace"
            onClick={() => cambiarModo('olvide')}
            disabled={cargando}
          >
            ¿Olvidaste tu contraseña?
          </button>
        )}

        <button
          className="enlace"
          onClick={() => cambiarModo(modo === 'login' ? 'registro' : 'login')}
          disabled={cargando}
        >
          {modo === 'login'
            ? '¿No tenés cuenta? Registrate'
            : '¿Ya tenés cuenta? Iniciá sesión'}
        </button>
      </main>
    )
  }

  if (pantalla === 'perfil') {
    return (
      <main className="tarjeta">
        {avisoConexion}
        <button className="volver" onClick={() => setPantalla('tareas')}>
          ← Volver a mis tareas
        </button>

        <h1>Mi cuenta</h1>
        <p className="subtitulo">{emailSesion}</p>

        <section className="seccion">
          <h2>Nombre de usuario</h2>
          <form className="formulario" onSubmit={guardarNombre}>
            <input
              value={nombreEditado}
              maxLength={30}
              onChange={(e) => setNombreEditado(e.target.value)}
              placeholder="Cómo querés que te llamemos"
            />
            <button
              className="primario"
              type="submit"
              disabled={guardandoNombre}
            >
              {guardandoNombre && <span className="spinner" />}
              {guardandoNombre ? 'Guardando…' : 'Guardar'}
            </button>
          </form>
          {errorNombre && <p className="error">{errorNombre}</p>}
          {mensajeNombre && <p className="mensaje">{mensajeNombre}</p>}
        </section>

        <section className="seccion">
          <h2>Cambiar contraseña</h2>
          <form className="formulario vertical" onSubmit={cambiarPassword}>
            <input
              type="password"
              value={passwordActual}
              autoComplete="current-password"
              onChange={(e) => setPasswordActual(e.target.value)}
              placeholder="Contraseña actual"
            />
            <input
              type="password"
              value={passwordNueva}
              autoComplete="new-password"
              onChange={(e) => setPasswordNueva(e.target.value)}
              placeholder="Contraseña nueva (mínimo 8 caracteres)"
            />
            <input
              type="password"
              value={passwordRepetida}
              autoComplete="new-password"
              onChange={(e) => setPasswordRepetida(e.target.value)}
              placeholder="Repetir la contraseña nueva"
            />
            <button
              className="primario"
              type="submit"
              disabled={cambiandoPassword}
            >
              {cambiandoPassword && <span className="spinner" />}
              {cambiandoPassword ? 'Guardando…' : 'Guardar contraseña'}
            </button>
          </form>
          {errorPassword && <p className="error">{errorPassword}</p>}
          {mensajePassword && <p className="mensaje">{mensajePassword}</p>}
        </section>

        <section className="seccion">
          <button className="secundario" onClick={cerrarSesion}>
            Cerrar sesión
          </button>
        </section>
      </main>
    )
  }

  const pendientes = tareas.filter((t) => !t.completada).length
  const categoriaPorId = new Map(categorias.map((c) => [c.id, c]))
  const tareasVisibles = tareas.filter((t) => {
    if (filtro === 'todas') return true
    if (filtro === 'sin') return t.categoriaId === null
    return t.categoriaId === filtro
  })

  return (
    <main className="tarjeta">
      {avisoConexion}
      <div className="barra-sesion">
        <button
          className="usuario"
          onClick={abrirPerfil}
          title={`Mi cuenta (${emailSesion})`}
        >
          {nombreUsuario ?? emailSesion}
        </button>
        <button className="secundario" onClick={cerrarSesion}>
          Cerrar sesión
        </button>
      </div>

      <h1>Lista de Tareas</h1>
      <p className="subtitulo">
        {tareas.length === 0
          ? 'Todavía no hay tareas. ¡Agregá la primera!'
          : `${pendientes} pendientes de ${tareas.length}`}
      </p>

      {error && <p className="error">{error}</p>}

      <details className="nueva-categoria">
        <summary>Nueva categoría</summary>
        <form onSubmit={agregarCategoria}>
          <div className="formulario">
            <input
              value={nombreCategoria}
              maxLength={30}
              onChange={(e) => setNombreCategoria(e.target.value)}
              placeholder="Nombre (por ejemplo, Trabajo)"
            />
            <button className="primario" type="submit">
              Crear
            </button>
          </div>
          <div className="colores">
            {COLORES.map((color) => (
              <button
                key={color}
                type="button"
                className={color === colorCategoria ? 'color elegido' : 'color'}
                style={{ '--color': color } as CSSProperties}
                aria-label={`Color ${color}`}
                onClick={() => setColorCategoria(color)}
              />
            ))}
          </div>
        </form>
      </details>

      {categorias.length > 0 && (
        <div className="filtros">
          <span className={filtro === 'todas' ? 'chip-grupo activo' : 'chip-grupo'}>
            <button className="chip" onClick={() => setFiltro('todas')}>
              Todas
            </button>
          </span>

          {categorias.map((c) => (
            <span
              key={c.id}
              className={filtro === c.id ? 'chip-grupo activo' : 'chip-grupo'}
              style={{ '--color': c.color } as CSSProperties}
            >
              <button className="chip" onClick={() => setFiltro(c.id)}>
                <span className="punto" />
                {c.nombre}
              </button>
              <button
                className="chip-quitar"
                onClick={() => eliminarCategoria(c)}
                aria-label={`Eliminar la categoría ${c.nombre}`}
              >
                ✕
              </button>
            </span>
          ))}

          <span className={filtro === 'sin' ? 'chip-grupo activo' : 'chip-grupo'}>
            <button className="chip" onClick={() => setFiltro('sin')}>
              Sin categoría
            </button>
          </span>
        </div>
      )}

      <form className="formulario" onSubmit={agregarTarea}>
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Nueva tarea..."
        />
        {categorias.length > 0 && (
          <select
            value={categoriaTarea}
            onChange={(e) => setCategoriaTarea(e.target.value)}
            aria-label="Categoría de la nueva tarea"
          >
            <option value="">Sin categoría</option>
            {categorias.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        )}
        <button className="primario" type="submit">
          Agregar
        </button>
      </form>

      {tareas.length > 0 && tareasVisibles.length === 0 && (
        <p className="mensaje">No hay tareas en este filtro.</p>
      )}

      <ul className="lista">
        {tareasVisibles.map((t) => {
          const categoria =
            t.categoriaId !== null ? categoriaPorId.get(t.categoriaId) : undefined

          return (
            <li
              key={t.id}
              className={t.completada ? 'tarea completada' : 'tarea'}
              style={{ '--color': categoria?.color } as CSSProperties}
            >
              <input
                type="checkbox"
                checked={t.completada}
                onChange={() => alternarCompletada(t.id)}
              />
              <span>{t.texto}</span>
              {categorias.length > 0 && (
                <select
                  value={t.categoriaId ?? ''}
                  onChange={(e) =>
                    cambiarCategoria(
                      t.id,
                      e.target.value === '' ? null : Number(e.target.value)
                    )
                  }
                  aria-label={`Categoría de la tarea ${t.texto}`}
                >
                  <option value="">Sin categoría</option>
                  {categorias.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              )}
              <button className="peligro" onClick={() => eliminarTarea(t.id)}>
                Eliminar
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}

export default App