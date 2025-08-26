#!/bin/bash
# Setting to not paginate the output from AWS instead print the whole output

function myEcho() {
    echo -e "\n === \xE2\x9C\x94 $1  === \n"
}

myEcho "Deploying on PROD"

export AWS_PAGER="cat"

AWS_PROFILE_FOR_DEPLOYMENT=$1
SCALE_DOWN_SERVICE=$2

if [ ! "$AWS_PROFILE_FOR_DEPLOYMENT" ]; then
    myEcho "aws profile not set"
    exit 2
fi

TASK_DEFINITION_NAME=prod-search-service-td
SERVICE_NAME=prod-search-service
CLUSTER=prod-backend-cluster
ACCOUNT_ID=$(aws --profile $AWS_PROFILE_FOR_DEPLOYMENT sts get-caller-identity --output text --query Account)
REGION=ap-south-1
IMAGE_TAG=$(git rev-parse --short HEAD)
IMAGE_NAME=prod-search-service-repo
PLATFORM=linux/ARM64
ARCHITECTURE=ARM64
CPU=2048
RAM=4096
ROLE=ECSTaskExecutionRole
STAGE=PROD
CONTAINER_NAME=prod-search-service

if [ -z "$ACCOUNT_ID" ]; then
    myEcho "AWS Credentials not set , please try again :("
    exit 2
fi

if [ $SCALE_DOWN_SERVICE ]; then
    echo "\n === Scalin the service down === \n"
    aws --profile $AWS_PROFILE_FOR_DEPLOYMENT ecs update-service --cluster $CLUSTER --service $SERVICE_NAME --desired-count 0
    exit
fi

myEcho "Starting deployment process for accountId : $ACCOUNT_ID" &&
    aws --profile $AWS_PROFILE_FOR_DEPLOYMENT ecr get-login-password --region $REGION | docker login --username AWS --password-stdin $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com &&
    docker build --platform=$PLATFORM -t $IMAGE_NAME --build-arg ssh_prv_key="$(cat ~/.ssh/id_rsa)" --build-arg ssh_pub_key="$(cat ~/.ssh/id_rsa.pub)" . &&
    myEcho "Image Build" &&
    docker tag $IMAGE_NAME:latest $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/$IMAGE_NAME:$IMAGE_TAG &&
    myEcho "Image Tagged" &&
    docker push $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/$IMAGE_NAME:$IMAGE_TAG &&
    myEcho "Image Pushed" &&
    python3 ./infra/create-task-definition.py --stage $STAGE --serviceName $SERVICE_NAME --imageTag $IMAGE_TAG --clusterName $CLUSTER --imageName $IMAGE_NAME --taskDefinition $TASK_DEFINITION_NAME --profile $AWS_PROFILE_FOR_DEPLOYMENT --tenantId $TENANT_ID --cpu $CPU --memory $RAM --architecture $ARCHITECTURE --ecsTaskExecutionRole $ROLE --ecsTaskRole $ROLE --containerName $CONTAINER_NAME &&
    python3 ./infra/update-service.py --stage $STAGE --serviceName $SERVICE_NAME --clusterName $CLUSTER --taskDefinition $TASK_DEFINITION_NAME --profile $AWS_PROFILE_FOR_DEPLOYMENT &&
    node ./scripts/deployment-notification-script.mjs $STAGE
