import { DescribeTableCommand, DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { app } from "./app.js";
import { env } from "./config/env.js";

async function start() {
  const client = new DynamoDBClient({
    region: env.aws.region,
    credentials: { accessKeyId: env.aws.accessKey, secretAccessKey: env.aws.secretKey },
  });
  await client.send(new DescribeTableCommand({ TableName: env.dynamo.table }));
  console.log("Conexion a DynamoDB OK");

  app.listen(env.port, () => {
    console.log(`VeteApi escuchando en el puerto ${env.port}`);
  });
}

start().catch((err) => {
  console.error("No se pudo iniciar el servidor:", err.message);
  process.exit(1);
});
