import boto3
import json
import os

import argparse
import sys

# Reading Command line arguments
parser = argparse.ArgumentParser()
parser.add_argument("--stage",
                    help="Stage to set in ENV of container DEV / QA / PROD", type=str, default="DEV")

parser.add_argument("--imageTag",
                    help="Image Tag eg. rc1 / 164e223 => this is the exact string pushed to repo", type=str, default="latest")

parser.add_argument("--ecsTaskExecutionRole",
                    help="ECS task execution role ", type=str, default="ecsTaskExecutionRole")

parser.add_argument("--ecsTaskRole",
                    help="ECS task role", type=str, default="ecsTaskExecutionRole")

parser.add_argument("--cpu",
                    help="cpu 256 / 512 / 1024 etc", type=int, default=256)

parser.add_argument("--memory",
                    help="memory 512 / 1024 / 2048 etc check for AWS doc for more details", type=int, default=512)

parser.add_argument("--portToRunServiceOnContainer", type=int, default=8080)

# Image Name
parser.add_argument("--imageName", type=str)

parser.add_argument("--region", type=str, default="ap-south-1")

parser.add_argument("--profile", type=str, default="unknown",
                    help="profile using which it should be deployed ff_dev / qa / production")

parser.add_argument("--architecture", type=str,
                    help="CPU architecture", default="X86_64")

parser.add_argument("--containerName", type=str,
                    help="Container Name to use while creating task definition")

parser.add_argument("--clusterName",
                    help="Service Cluster Name", type=str, default="")

parser.add_argument("--serviceName",
                    help="Service Name", type=str)


# Task Definition
parser.add_argument("--taskDefinition", type=str)
args = parser.parse_args()
print("Command line arguments", args)


session = boto3.Session(profile_name=args.profile)

# ECS
client = session.client("ecs", region_name=f'{args.region}')

AccountId = session.client('sts').get_caller_identity().get('Account')

print("Account Id : ", AccountId)

tags = [
    {
        'key': 'DOMAIN',
        'value': 'flowAutomateBackend'
    },
    {
        'key': 'ENV',
        'value': args.stage
    },
    {
        'key': 'Name',
        'value': args.taskDefinition
    },
    {
        'key': 'service:cluster',
        'value': args.clusterName
    },
    {
        'key': 'service:name',
        'value': args.serviceName
    }
]

# get container name
def get_container_name():
    if args.containerName is None:
        return args.taskDefinition
    return args.containerName


# mapping for the stage to node env
mapForNodeEnv = {
    "DEV": "development",
    "QA": "qa",
    "PROD": "production",
}

# get node env for putting in env variable
def get_node_env():
    return mapForNodeEnv[args.stage]


logConfigurationForCloudwatchOnly = {
    "logDriver": "awslogs",
    "options": {
        "awslogs-group": f"/ecs/{args.taskDefinition}",
        "awslogs-create-group": "true",
        "awslogs-region": f'{args.region}',
        "awslogs-stream-prefix": "ecs"
    },
}

applicationContainer = {
    "name": get_container_name(),
    "image": f'{AccountId}.dkr.ecr.{args.region}.amazonaws.com/{args.imageName}:{args.imageTag}',
    "cpu": args.cpu,
    "memory": args.memory,
    "portMappings": [
        {
            "name": f'{get_container_name()}-8080-tcp',
            "containerPort": args.portToRunServiceOnContainer,
            "hostPort": args.portToRunServiceOnContainer,
            "protocol": "tcp",
            "appProtocol": "http"
        }
    ],
    "essential": True,
    "environment": [
        {
            "name": "NODE_ENV",
            "value": get_node_env()
        },
        {
            "name": "REGION",
            "value": args.region
        },
        {
            "name": "PORT",
            "value": "8080"
        }
    ],
    "environmentFiles": [],
    "mountPoints": [],
    "volumesFrom": [],
    "secrets": [
        {
            "name": "DOMAIN",
            "valueFrom": f'arn:aws:secretsmanager:{args.region}:{AccountId}:secret:backendsecrets:DOMAIN::'
        },
        {
            "name": "JWT_SECRET_KEY",
            "valueFrom": f'arn:aws:secretsmanager:{args.region}:{AccountId}:secret:backendsecrets:JWT_SECRET_KEY::'
        },
        {
            "name": "enabledClient",
            "valueFrom": f'arn:aws:secretsmanager:{args.region}:{AccountId}:secret:backendsecrets:enabledSearchClient::'
        }
    ],
    "ulimits": [],
}

containerDefinitions = []


containerDefinitions.append(applicationContainer)

if args.stage == "PROD" or args.stage == 'PROD2':
    applicationContainer["logConfiguration"] = logConfigurationForCloudwatchOnly

response = client.register_task_definition(
    containerDefinitions=containerDefinitions,
    executionRoleArn=f'arn:aws:iam::{AccountId}:role/{args.ecsTaskExecutionRole}',
    family=args.taskDefinition,
    networkMode="awsvpc",
    requiresCompatibilities=[
        "FARGATE"
    ],
    cpu=str(args.cpu),
    memory=str(args.memory),
    runtimePlatform={
        'cpuArchitecture': args.architecture,
        'operatingSystemFamily': 'LINUX'
    },
    taskRoleArn=f'arn:aws:iam::{AccountId}:role/{args.ecsTaskRole}',
    tags=tags
)
print(json.dumps(response["ResponseMetadata"], indent=4,
      default=str), "\n === Task Definition Create / Updates === \n")
