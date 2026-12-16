import React, {useState} from 'react'
import axios from 'axios'
import Cookies from 'universal-cookie'
import { set } from 'idb-keyval'
import { WelcomeMessage } from './style.js'
import { saveSessionToken } from '../services/session'

const cookies = new Cookies();


export default function Login () {



    const [isLogin, setIsLogin] = useState('')


    async function completeLogin (data) {
      await set('userData', {
        id : data.id,
        name: data.name,
        surname: data.surname,
        role: data.role,
        email: data.email
      })
      saveSessionToken(data.token)
      cookies.set('id', data.id, {path:"/", sameSite: 'lax', maxAge: 31536000 })
      cookies.set('email', data.email, {path:"/" ,sameSite: 'lax', maxAge: 31536000 })
      setIsLogin(true)
      window.location.href = "/"
    }

      function validateLogin (e) {
        e.preventDefault()
        let loginForm = document.querySelector("#loginForm")
        let loginFormData = new FormData(loginForm)

        let user = {
            username: loginFormData.get('username'),
            password: loginFormData.get('password')
        }

        let url = `${process.env.REACT_APP_API_URL}/login`

        // The typed password goes over HTTPS; the API verifies it (SEC-006 S1).
        axios.post(url, {
            email:user.username,
            password:user.password
        }, {
          withCredentials: true
        })
        .then(response => {


          return response.data
        })
        .then(data => {
          if (data.accountInactive) {
            setIsLogin('inactive')
          } else if (!data.status) {

            setIsLogin(false)
          } else {
            return completeLogin(data)
          }
        })
        .catch(error => {
          setIsLogin(error.response && error.response.status === 429 ? 'blocked' : false)
        })

/*         if (user.username == "admin" && user.password == "admin") {
            setIsLogin(true)
            navigate('/')
        } else {
            setIsLogin(false)
        } */

      }


      return (



            <div className="signin">
              <form name="loginForm" id="loginForm" className="signin-form">
                <WelcomeMessage>
                <h2 style={{textAlign:"center"}}>El equipo de Japi le da la bienvenida
</h2>
<h4 style={{textAlign:"center"}}>Acceda a su cuenta completando sus credenciales</h4>
<br></br>
<h6>Al iniciar sesión encontrará:</h6>
  <h5 style={{color: "#fff", fontWeight:"bold"}}>Educadores</h5>

<ol>
  <li>Información de avance en Japi de su curso y de cada uno de los estudiantes</li>
  <li>Información del desarrollo de las habilidades que sus estudiantes han practicado
durante Japi</li>
<li>Resultados de la evaluación de habilidades medidas en los estudiantes</li>
</ol>


<h5 style={{color: "#fff", fontWeight:"bold"}}>Apoderados</h5>

<ol>
  <li>Información de avance en Japi de su hijo/a o pupilo/a</li>
  <li>Información del desarrollo de las habilidades que su hijo/a o pupilo/a ha practicado
durante Japi</li>
<li>Resultados de la evaluación de habilidades medidas en su hijo/a o pupilo/a</li>
</ol>


                </WelcomeMessage>
                <img src="/logo.png" alt="logo"/>
                <h2 className="signin-title">Ingreso</h2>
                <input type="text" name="username" placeholder='Username'/>
                <input type="password" name="password" placeholder='Password'/>
                              

              {
                isLogin === false &&
                <div className="alert alert-warning" role="alert">
                  <strong>Correo o contraseña incorrectos.</strong>
                  <br />
                  Si no tienes tu contraseña o la olvidaste, pídela al administrador de SELB.
                </div>
              }
              {
                isLogin === 'inactive' &&
                <div className="alert alert-warning" role="alert">Tu cuenta está desactivada. Contacta al administrador de SELB.</div>
              }
              {
                isLogin === 'blocked' &&
                <div className="alert alert-warning" role="alert">Demasiados intentos fallidos. Espera 15 minutos e intenta de nuevo.</div>
              }

                <button
              id="signin-button"
              className='btn btn-primary'
              onClick={validateLogin}
              > Ingresar </button>

              </form>


            </div>



      )

}