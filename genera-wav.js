import "dotenv/config"
import * as sdk from "microsoft-cognitiveservices-speech-sdk"

//Lectura de .env
const { SPEECH_ENDPOINT, SPEECH_KEY, SPEECH_VOICE } = process.env

if (!SPEECH_ENDPOINT || !SPEECH_KEY) {
  console.error("Faltan definir parámetros de Foundry AI")
  process.exit(1)
}

//Creación (activación) del servicio
const speechConfig = sdk.SpeechConfig.fromEndpoint(
  new URL(SPEECH_ENDPOINT), SPEECH_KEY
)
speechConfig.speechSynthesisVoiceName = SPEECH_VOICE || "es-PE-CamilaNeural"
//configuracion rpevio a al generacion
const audioConfig = sdk.AudioConfig.fromAudioFileOutput("salida.wav")
const synthesizer = new sdk.SpeechSynthesizer(speechConfig, audioConfig)

// se generara un archivo wav (ondas / sonido)

const texto = `¡Hola! Mucho gusto, soy Carlos, un pata común y corriente de por acá.
La verdad es que no tengo nada fuera de lo normal: me levanto temprano, me tomo mi 
café antes de arrancar el día y trato de cumplir con mis cosas del trabajo o los
 estudios sin complicarme mucho la vida. Como cualquiera, tengo días buenos en los
  que todo fluye y otros en los que solo quiero llegar a mi casa a descansar.`




synthesizer.speakTextAsync(texto, (result) =>{
  if(result.reason === sdk.ResultReason.SynthesizingAudioCompleted){
    console.log("Audio generado, verifique salida.wav")
  }else{
    console.error("Error:", result.errorDetails)
  }
  synthesizer.close()
}, (error) => {
  console.error ("Error en el servicio:", error)
  synthesizer.close()
})