import boto3
import json
import os

import argparse
import sys

parser = argparse.ArgumentParser()
parser.add_argument("--desiredTaskCount",
                    help="Do the bar option", type=int, default=2)
parser.add_argument("--stage",
                    help="Stage to set in ENV of container local / development / qa / production", type=str, default="development")

parser.add_argument("--clusterName",
                    help="Service Cluster Name", type=str, default="")

parser.add_argument("--serviceName",
                    help="Service Name", type=str)

parser.add_argument("--taskDefinition",
                    help="Task Definition NAme", type=str)

parser.add_argument("--profile",help="aws profile ff_dev / qa / production", type=str, default="unknown")

parser.add_argument("--region",
                    help="AWS Region To deploy", type=str, default="ap-south-1")

args = parser.parse_args()
print("Command line arguments", args)


session = boto3.Session(profile_name=args.profile)
client = session.client("ecs", region_name=args.region)
AccountId = session.client('sts').get_caller_identity().get('Account')

existingServiceResponse = client.describe_services(
    cluster=args.clusterName,
    services=[
        args.serviceName,
    ]
)

print ("\n Existing task count : ", existingServiceResponse["services"][0]["desiredCount"])

currentTaskCount = existingServiceResponse["services"][0]["desiredCount"]
requiredTaskCount = currentTaskCount if currentTaskCount > 0 else args.desiredTaskCount

print("\n === Updating Service with task count : ", requiredTaskCount, " === \n")

response = client.update_service(
    cluster=args.clusterName,
    service=args.serviceName,
    desiredCount=requiredTaskCount,
    taskDefinition=args.taskDefinition,
    forceNewDeployment=True,
    
    enableECSManagedTags=True,
    propagateTags='TASK_DEFINITION',
)

print(json.dumps(response["ResponseMetadata"], indent=4,
      default=str), "\n === Service Updated === \n")
