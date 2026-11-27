import "dotenv/config"
import * as sdk from "microsoft-cognitiveservices-speech-sdk"
import { error } from "node:console"
import fs from "node:fs"

//ibjetis
const fragmentos = []
let finalizado = true

function finalizar () {
  finalizado = true//yrmtinst ptovrdo
  recognizer.stopContinuousRecognitionAsync(() => {
    console.log("Transrcipcion completa")
    console.log(fragmentos.join(" ") || "No se reoconocio la voz")
    recognizer.close()
  }, (errr) => {
    console.error(errr)
    recognizer.close()
  })
  

}
//LECTURA DE .ENV
  const { SPEECH_ENDPOINT, SPEECH_KEY, SPEECH_LENGUAGE } = process.env
  if(!SPEECH_ENDPOINT || !SPEECH_KEY){
    console.error("Faltan definir parametros de foyundry AI")
    process.exit(1)
  }


//Nombre del archivo fisico
const archivo = "salida.wav"
//validamos la existencia del archivo
if(!fs.existsSync(archivo)){
  console.error("No encontramos el archivo: ", archivo)
  process.exit(1)
}
//configuracion

const speechConfig = sdk.SpeechConfig.fromEndpoint(
  new URL(SPEECH_ENDPOINT), SPEECH_KEY
)
speechConfig.speechRecognitionLanguage = SPEECH_LENGUAGE || "es-ES"

const audioConfig = sdk.AudioConfig.fromWavFileInput(fs.readFileSync(archivo))
const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig)

recognizer.recognized = (_sender, e) => {
  if (e.result.reason === sdk.ResultReason.RecognizedSpeech){
    console.log(e.result.text)
    fragmentos.push(e.result.text)

  }
}
recognizer.canceled= (_sender, e) => {
  if (e.result.reason === sdk.CancellationReason.Error){
    console.error("Error: ", e.errorDetails)

  }
}
recognizer.sessionStopped= () => {
  finalizar()
}


recognizer.startContinuousRecognitionAsync( () => {})