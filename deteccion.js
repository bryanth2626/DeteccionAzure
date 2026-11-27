import "dotenv/config"
import * as sdk from "microsoft-cognitiveservices-speech-sdk"
import readline from "node:readline"
import { spawn } from "node:child_process"

const {  SPEECH_ENDPOINT, SPEECH_KEY, SPEECH_LANGUAGE, MIC_DEVICE } = process.env

if (!SPEECH_ENDPOINT || !SPEECH_KEY){
  console.error("Es necesario el endpoint y la clave, verifique .env")
  process.exit(1)
}
if(!MIC_DEVICE){
  console.error("Debe definir el input para el generador de ondas (microfonos)")
  process.exit(1)
}
// bandera
let detenido = false
//Configuration
const speechConfig = sdk.SpeechConfig.fromEndpoint(
  new URL(SPEECH_ENDPOINT), SPEECH_KEY
)
speechConfig.speechRecognitionLanguage = SPEECH_LANGUAGE || "es-ES"

//Formato requerido por azure: WAW PCM 16 KHZ, 16 BITS

const pushStream = sdk.AudioInputStream.createPushStream(
  sdk.AudioStreamFormat.getWaveFormatPCM(16000, 16, 1)
)
const audioConfig = sdk.AudioConfig.fromStreamInput(pushStream)
const recognizer = new sdk.SpeechRecognizer(speechConfig, audioConfig)
//Deteccion de audio

const ffmpeg = spawn (
  "ffmpeg",
  [
    "-loglevel", "error",
    "-f", "dshow",
    "-i", `audio=${MIC_DEVICE}`,
    "-ar", "16000",
    "-ac", "1",
    "-f", "s16le",
    "pipe:1"
  ],
  { stdio: ["ignore", "pipe", "pipe"]}
)
//error en "tuberia" canal de comunicaion
ffmpeg.on("error", (error) => {
  if(error.code === 'ENOENT'){
    console.error('No se enconttró FFmpeg, procesa a instalardo con winget install...')

  }else{
    console.error('Error al inicial FFmpeg, verifique versiones: ', error.message)
  }
  process.exit(1)
})
//Error en el procesamiento
ffmpeg.stderr.on("data", () => {})

//proceso se ejecuta correctamente
ffmpeg.stdout.on("data", (data) =>{
  pushStream.write(data)
})
//continuamos ocon recognizer
function detener (){
  if (detenido) return
  detenido = true
  console.log("\nDeteniendo..")
  ffmpeg.kill()
  pushStream.close()
  recognizer.stopContinuousRecognitionAsync(() => {
    recognizer.close()
    process.exit(1)
  })

}
function limpiarLinea(){
  readline.clearLine(process.stdout, 0)
  readline.cursorTo(process.stdout, 0)
}
//reconociendo..
recognizer.recognizing = (_sender, e) => {
  limpiarLinea()
  //imprimir en la consola pero sin saltos de linea
  process.stdout.write(e.result.text)
}




//identificando
recognizer.recognized = (_sender, e) => {
  if (e.result.reason === sdk.ResultReason.RecognizedSpeech){
    limpiarLinea()
    console.log(e.result.text)
  }
}
//cancela
recognizer.canceled = (_sender, e) => {
  if (e.reason === sdk.CancellationReason.Error){
    console.error(`Error: ${e.errorDetails}`)
  }
  detener()
}
//streaming
recognizer.startContinuousRecognitionAsync(() => {
  console.log(`Escuchando (Idioma: ${speechConfig.speechRecognitionLanguage}, ... habka ahora. Pulsa CTRL + C para detener\n`)

}, (error) => {
  console.error(`Error al inicial reconocimiento: ${error}`)
  ffmpeg.kill()
  recognizer.close()
  process.exit(1)

})
//Proceso concretado

//inicial la deteccion de sonido
process.on("SIGINT", detener)