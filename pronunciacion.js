import "dotenv/config"
import * as sdk from "microsoft-cognitiveservices-speech-sdk"
import * as readline from "node:readline/promises"
import { spawn } from "node:child_process"

const { SPEECH_ENDPOINT, SPEECH_KEY, PA_LANGUAGE, MIC_DEVICE } = process.env

if (!SPEECH_ENDPOINT || !SPEECH_KEY) {
    console.error("Es necesario el endpoint y la clave, verifique .env")
    process.exit(1)
}

if (!MIC_DEVICE) {
    console.error("Debe definir el input para el generador de ondas (micrófono)")
    process.exit(1)
}
const FRUTAS = [
  "apple",
  "banana",
  "strawberry",
  "pineapple",
  "watermelon",
  "cherry",
  "orange",
  "grape"
]
const speechConfig = sdk.SpeechConfig.fromEndpoint(
  new URL(SPEECH_ENDPOINT), SPEECH_KEY

)
//PARA ESTA OCASION DE PROCEESA EN INGLES
speechConfig.speechRecognitionLanguage = PA_LANGUAGE || "en-US"

function evaluarPalabra(palabra){
  return new Promise((resolve, reject)=>{
    const pushStream = sdk.AudioInputStream.createPushStream(
      sdk.AudioStreamFormat.getWaveFormatPCM(16000, 16, 1)
    )
    const audioConfig = sdk.AudioConfig.fromStreamInput(pushStream)
    const recognizer = new sdk.SpeechRecognizer (speechConfig, audioConfig)

    //texto de referencia = l palabta que deberia pronunciarse
    //el ultimo parametro del conductor detecta miisones, insercciones y errorrs
    const pronConfig = new sdk.PronunciationAssessmentConfig(
      palabra,
      sdk.PronunciationAssessmentGradingSystem.HundredMark,
      sdk.PronunciationAssessmentGranularity.Phoneme,
      true
    )
    //EWl modelo trabajará em nase a la pronunciacion (leer, ni generar)
    pronConfig.applyTo(recognizer)
    //detecciopn del microfono:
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
    let terminado = false
    //funccion para finalizar
    const cerrar = () => {
      if (terminado) return
      terminado = true
      ffmpeg.kill()
      pushStream.close()
      recognizer.close()
    }
    //eventos de ffmpeg

    ffmpeg.on("error", (error) => {
      cerrar()
      reject(
        error.code === 'ENOENT'
          ? new Error('No se encontró FFmpeg')
          : error
      )
    })


    ffmpeg.stderr.on("data", (error) => { console.error(error) })
    ffmpeg.stdout.once("data", () => { console.log("Habla ahora...") })
    ffmpeg.stdout.on("data", (data) => { pushStream.write(data) })
    //el algoritmo temrina solo cuandi
    recognizer.recognizeOnceAsync(
      (result) => {
        let salida
        if (result.reason === sdk.ResultReason.RecognizedSpeech){
          const pa = sdk.PronunciationAssessmentResult.fromResult(result)
          const palabraDetalle = pa.detailResult?.Words?.[0]

          //objeto que contiene toda la metadata
          salida = {
            ok: true,
            reconocido: result.text,
            pronunciacion: pa.pronunciationScore,
            precision: pa.accuracyScore,
            fluidez: pa.fluencyScore,
            completitud: pa.completenessScore,
            tipoError: palabraDetalle?.PronunciationAssessment?.ErrorType ?? "None",
            fonemas: (palabraDetalle?.Phonemes ?? []).map((p) => ({
              fonema: p.Phoneme,
              puntaje: p.PronunciationAssessment?.accuracyScore
            }))
          }
          cerrar()
          resolve(salida)
        }
        else {
          cerrar()
          resolve({
              ok: false,
              motivo: "No se reconoció ninguna palabra"
          })
        }
      }, //fin resultado
      (error) => {
        cerrar()
        reject(new Error(String(error)))
      }
    )//recognizeOndeAsync
  })//promesa

} //Funcion

//Excelente, aceptable
function nivel(puntaje){
  if(puntaje >= 80) return "Exceoente"
  if (puntaje >= 60) return "Aceptable"
  return "Necesota practca"

}
//r representa el objeto salida construido en la funcion "evaluarpalaabra"
function mostrarResultado(palabra, r){
  if(!r.ok){
    console.log(r.motivo)
    return
  }
  //el objeto salida confrim a travez de ok q funcionó
  console.log(`Reconocido: ${r.reconocido}`)
  console.log(`Pronunciacion: ${r.pronunciacion}`)
  console.log(`Precision: ${r.precision}`)
  console.log(`Fluidez: ${r.fluidez}`)
  console.log(`Completitud: ${r.completitud}`)

  //Solo en algunos casos hay errores
  if(r.tipoError !== 'None') { console.log(`Tipo de error: ${r.tipoError}`) }

  //Fonemoas... es un arreglo (queda pendiente)

  if (r.fonemas.length > 0){
    //pendiente perro caliente
  }

}
async function main(){
  //permite intereactual con la temrinal (entrada / slaqida
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  const resultados = []
  console.log(`Evaluacion de pronunciacion Ingles`)
  console.log(`Total de palabras: ${FRUTAS.length}`)

  //Mostramos una f
  for (const palabra of FRUTAS){
    console.log(`\nPalabra: ${palabra}`)
    const respuesta = (await rl.question("[Enter] para grabar, [s] para saltar")
  
  )
      .trim()
      .toLowerCase()
      if(respuesta === "q") break
      if(respuesta === "s") continue

      //Evaluacion...
      try{
        const r = await evaluarPalabra (palabra)
        mostrarResultado(palabra, r)
        if (r.ok) resultados.push({ palabra, ...r})

      }catch(e){
        console.error(e)
      }
      //No necesitamos seguir leyedo la temrinal

      //resumene gloal => resultados
      if (resultados.length >0){
        console.log("\n*** RESUMEN ***")
        console.table(
          resultados.map((r) => ({
            palabra: r.palabra,
            pronunciacion: r.pronunciacion,
            precision: r.precision,
            nivel: nivel(r.pronunciacion)
          }))
        )
     }
  }
  rl.close()


}
main()